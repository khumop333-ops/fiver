import { and, eq, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  escrowTransactions,
  gigApplications,
  gigMessages,
  gigs,
  paymentIntents,
  reviews,
  users,
  workerProfiles,
} from "@/lib/db/schema";
import { platformFeeCents } from "@/lib/config";
import { generatePin, uid } from "@/lib/utils";
import {
  buildReference,
  initializeTransaction,
  isLivePayments,
} from "@/lib/paystack";
import { domainErrorResult, fail } from "@/lib/domain";
import { isUploadOwned } from "@/lib/uploads";

export interface MarketResult {
  ok: boolean;
  reason?: string;
  id?: string;
}

function resultError(error: unknown): MarketResult {
  return domainErrorResult(error) ?? { ok: false, reason: "unknown-error" };
}

export function createGig(
  buyerId: string,
  input: {
    title: string;
    category: string;
    description: string;
    suburb: string;
    address: string;
    scheduledAt: Date;
    durationHours: number;
    budgetCents: number;
  },
): MarketResult {
  if (!Number.isSafeInteger(input.budgetCents) || input.budgetCents < 1000) {
    return { ok: false, reason: "invalid-budget" };
  }
  if (!Number.isSafeInteger(input.durationHours) || input.durationHours < 1) {
    return { ok: false, reason: "invalid-duration" };
  }
  if (Number.isNaN(input.scheduledAt.getTime())) {
    return { ok: false, reason: "invalid-date" };
  }
  const fee = platformFeeCents(input.budgetCents);
  const id = uid("gig");
  try {
    db.insert(gigs)
      .values({
        id,
        buyerId,
        title: input.title.trim(),
        category: input.category,
        description: input.description.trim(),
        suburb: input.suburb.trim(),
        address: input.address.trim(),
        scheduledAt: input.scheduledAt,
        durationHours: input.durationHours,
        workerPayoutCents: input.budgetCents,
        platformFeeCents: fee,
        totalChargeCents: input.budgetCents + fee,
        completionPin: generatePin(),
        status: "OPEN",
      })
      .run();
    return { ok: true, id };
  } catch (error) {
    return resultError(error);
  }
}

export function cancelGig(gigId: string, buyerId: string): MarketResult {
  try {
    return db.transaction((tx) => {
      const gig = tx.select().from(gigs).where(eq(gigs.id, gigId)).get();
      if (!gig) fail("gig-not-found");
      if (gig.buyerId !== buyerId) fail("not-owner");
      if (gig.status !== "OPEN" && gig.status !== "PENDING_PAYMENT") {
        fail("gig-not-cancellable");
      }
      const confirmedDeposit = tx
        .select()
        .from(escrowTransactions)
        .where(
          and(
            eq(escrowTransactions.gigId, gigId),
            eq(escrowTransactions.type, "PAYSTACK_DEPOSIT"),
            eq(escrowTransactions.status, "CONFIRMED"),
          ),
        )
        .get();
      if (confirmedDeposit) fail("deposit-already-confirmed");

      const update = tx
        .update(gigs)
        .set({ status: "CANCELLED", updatedAt: new Date() })
        .where(and(eq(gigs.id, gig.id), eq(gigs.buyerId, buyerId)))
        .run();
      if (update.changes !== 1) fail("gig-state-changed");
      tx.update(paymentIntents)
        .set({ status: "CANCELLED", updatedAt: new Date() })
        .where(
          and(eq(paymentIntents.gigId, gigId), eq(paymentIntents.status, "PENDING")),
        )
        .run();
      return { ok: true, id: gigId };
    });
  } catch (error) {
    return resultError(error);
  }
}

export function applyToGig(
  gigId: string,
  workerId: string,
  note: string,
): MarketResult {
  try {
    return db.transaction((tx) => {
      const gig = tx.select().from(gigs).where(eq(gigs.id, gigId)).get();
      if (!gig) fail("gig-not-found");
      if (gig.status !== "OPEN") fail("gig-not-open");
      if (gig.buyerId === workerId) fail("cannot-apply-to-own-gig");
      const profile = tx
        .select()
        .from(workerProfiles)
        .where(eq(workerProfiles.userId, workerId))
        .get();
      if (!profile) fail("worker-profile-missing");
      if (profile.verificationStatus !== "VERIFIED") fail("worker-not-verified");
      const existing = tx
        .select()
        .from(gigApplications)
        .where(
          and(
            eq(gigApplications.gigId, gigId),
            eq(gigApplications.workerId, workerId),
          ),
        )
        .get();
      if (existing) fail("already-applied");
      const id = uid("app");
      tx.insert(gigApplications)
        .values({ id, gigId, workerId, note: note.trim() || null, status: "PENDING" })
        .run();
      return { ok: true, id };
    });
  } catch (error) {
    return resultError(error);
  }
}

export function acceptApplication(
  gigId: string,
  applicationId: string,
  buyerId: string,
): MarketResult {
  try {
    return db.transaction((tx) => {
      const gig = tx.select().from(gigs).where(eq(gigs.id, gigId)).get();
      if (!gig) fail("gig-not-found");
      if (gig.buyerId !== buyerId) fail("not-owner");
      if (gig.status !== "OPEN") fail("gig-not-open");
      const application = tx
        .select()
        .from(gigApplications)
        .where(eq(gigApplications.id, applicationId))
        .get();
      if (!application || application.gigId !== gigId) fail("application-not-found");
      if (application.status !== "PENDING") fail("application-not-pending");
      const profile = tx
        .select()
        .from(workerProfiles)
        .where(eq(workerProfiles.userId, application.workerId))
        .get();
      if (!profile || profile.verificationStatus !== "VERIFIED") {
        fail("worker-not-verified");
      }
      const update = tx
        .update(gigs)
        .set({ workerId: application.workerId, status: "PENDING_PAYMENT", updatedAt: new Date() })
        .where(and(eq(gigs.id, gig.id), eq(gigs.status, "OPEN")))
        .run();
      if (update.changes !== 1) fail("gig-state-changed");
      tx.update(gigApplications)
        .set({ status: "ACCEPTED" })
        .where(eq(gigApplications.id, application.id))
        .run();
      tx.update(gigApplications)
        .set({ status: "DECLINED" })
        .where(
          and(
            eq(gigApplications.gigId, gigId),
            ne(gigApplications.id, application.id),
            eq(gigApplications.status, "PENDING"),
          ),
        )
        .run();
      return { ok: true, id: gigId };
    });
  } catch (error) {
    return resultError(error);
  }
}

/** Book a verified worker directly without waiting for an application. */
export function bookWorker(
  gigId: string,
  buyerId: string,
  workerId: string,
): MarketResult {
  try {
    return db.transaction((tx) => {
      const gig = tx.select().from(gigs).where(eq(gigs.id, gigId)).get();
      if (!gig) fail("gig-not-found");
      if (gig.buyerId !== buyerId) fail("not-owner");
      if (gig.status !== "OPEN") fail("gig-not-open");
      if (gig.buyerId === workerId) fail("cannot-book-own-gig");
      const profile = tx
        .select()
        .from(workerProfiles)
        .where(eq(workerProfiles.userId, workerId))
        .get();
      if (!profile || profile.verificationStatus !== "VERIFIED") {
        fail("worker-not-verified");
      }
      const update = tx
        .update(gigs)
        .set({ workerId, status: "PENDING_PAYMENT", updatedAt: new Date() })
        .where(and(eq(gigs.id, gig.id), eq(gigs.status, "OPEN")))
        .run();
      if (update.changes !== 1) fail("gig-state-changed");
      const existing = tx
        .select()
        .from(gigApplications)
        .where(
          and(eq(gigApplications.gigId, gigId), eq(gigApplications.workerId, workerId)),
        )
        .get();
      if (existing) {
        tx.update(gigApplications).set({ status: "ACCEPTED" }).where(eq(gigApplications.id, existing.id)).run();
      } else {
        tx.insert(gigApplications)
          .values({ id: uid("app"), gigId, workerId, note: "Direct booking", status: "ACCEPTED" })
          .run();
      }
      tx.update(gigApplications)
        .set({ status: "DECLINED" })
        .where(
          and(
            eq(gigApplications.gigId, gigId),
            ne(gigApplications.workerId, workerId),
            eq(gigApplications.status, "PENDING"),
          ),
        )
        .run();
      return { ok: true, id: gigId };
    });
  } catch (error) {
    return resultError(error);
  }
}

export function declineApplication(
  applicationId: string,
  buyerId: string,
): MarketResult {
  try {
    return db.transaction((tx) => {
      const application = tx
        .select()
        .from(gigApplications)
        .where(eq(gigApplications.id, applicationId))
        .get();
      if (!application) fail("application-not-found");
      const gig = tx.select().from(gigs).where(eq(gigs.id, application.gigId)).get();
      if (!gig || gig.buyerId !== buyerId) fail("not-owner");
      if (application.status !== "PENDING") fail("application-not-pending");
      const update = tx
        .update(gigApplications)
        .set({ status: "DECLINED" })
        .where(and(eq(gigApplications.id, application.id), eq(gigApplications.status, "PENDING")))
        .run();
      if (update.changes !== 1) fail("application-not-pending");
      return { ok: true, id: applicationId };
    });
  } catch (error) {
    return resultError(error);
  }
}

export function startGig(gigId: string, workerId: string): MarketResult {
  try {
    return db.transaction((tx) => {
      const gig = tx.select().from(gigs).where(eq(gigs.id, gigId)).get();
      if (!gig) fail("gig-not-found");
      if (gig.workerId !== workerId) fail("not-assigned");
      if (gig.status !== "FUNDED_ESCROW") fail("gig-not-funded");
      const update = tx
        .update(gigs)
        .set({ status: "IN_PROGRESS", updatedAt: new Date() })
        .where(and(eq(gigs.id, gig.id), eq(gigs.status, "FUNDED_ESCROW")))
        .run();
      if (update.changes !== 1) fail("gig-state-changed");
      return { ok: true, id: gigId };
    });
  } catch (error) {
    return resultError(error);
  }
}

export function submitProof(
  gigId: string,
  workerId: string,
  proofPhotoUrl: string,
): MarketResult {
  try {
    return db.transaction((tx) => {
      const gig = tx.select().from(gigs).where(eq(gigs.id, gigId)).get();
      if (!gig) fail("gig-not-found");
      if (gig.workerId !== workerId) fail("not-assigned");
      if (gig.status !== "IN_PROGRESS") fail("gig-not-in-progress");
      if (!isUploadOwned(proofPhotoUrl, workerId, "PROOF_PHOTO", gigId)) {
        fail("invalid-proof-upload");
      }
      const update = tx
        .update(gigs)
        .set({ proofPhotoUrl, updatedAt: new Date() })
        .where(and(eq(gigs.id, gig.id), eq(gigs.status, "IN_PROGRESS")))
        .run();
      if (update.changes !== 1) fail("gig-state-changed");
      return { ok: true, id: gigId };
    });
  } catch (error) {
    return resultError(error);
  }
}

export function raiseDispute(gigId: string, userId: string): MarketResult {
  try {
    return db.transaction((tx) => {
      const gig = tx.select().from(gigs).where(eq(gigs.id, gigId)).get();
      if (!gig) fail("gig-not-found");
      if (gig.buyerId !== userId && gig.workerId !== userId) fail("not-participant");
      if (gig.status !== "FUNDED_ESCROW" && gig.status !== "IN_PROGRESS") {
        fail("gig-not-disputable");
      }
      const update = tx
        .update(gigs)
        .set({ status: "DISPUTED", updatedAt: new Date() })
        .where(and(eq(gigs.id, gig.id), eq(gigs.status, gig.status)))
        .run();
      if (update.changes !== 1) fail("gig-state-changed");
      return { ok: true, id: gigId };
    });
  } catch (error) {
    return resultError(error);
  }
}

export function submitReview(
  gigId: string,
  reviewerId: string,
  rating: number,
  comment: string,
): MarketResult {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, reason: "invalid-rating" };
  }
  try {
    return db.transaction((tx) => {
      const gig = tx.select().from(gigs).where(eq(gigs.id, gigId)).get();
      if (!gig) fail("gig-not-found");
      if (gig.buyerId !== reviewerId) fail("not-buyer");
      if (gig.status !== "COMPLETED") fail("gig-not-completed");
      if (!gig.workerId) fail("no-worker");
      const existing = tx.select().from(reviews).where(eq(reviews.gigId, gigId)).get();
      if (existing) fail("already-reviewed");
      tx.insert(reviews)
        .values({
          id: uid("rev"),
          gigId,
          reviewerId,
          revieweeId: gig.workerId,
          rating,
          comment: comment.trim() || null,
        })
        .run();
      const all = tx
        .select({ rating: reviews.rating })
        .from(reviews)
        .where(eq(reviews.revieweeId, gig.workerId))
        .all();
      const average = all.reduce((sum, row) => sum + row.rating, 0) / all.length;
      tx.update(workerProfiles)
        .set({ avgRatingCents: Math.round(average * 100), updatedAt: new Date() })
        .where(eq(workerProfiles.userId, gig.workerId))
        .run();
      return { ok: true, id: gigId };
    });
  } catch (error) {
    return resultError(error);
  }
}

export function sendGigMessage(
  gigId: string,
  senderId: string,
  body: string,
): MarketResult {
  if (!body.trim() || body.length > 2000) return { ok: false, reason: "invalid-message" };
  try {
    return db.transaction((tx) => {
      const gig = tx.select().from(gigs).where(eq(gigs.id, gigId)).get();
      if (!gig) fail("gig-not-found");
      if (gig.buyerId !== senderId && gig.workerId !== senderId) fail("not-participant");
      if (!["FUNDED_ESCROW", "IN_PROGRESS", "DISPUTED", "COMPLETED"].includes(gig.status)) {
        fail("deal-room-locked");
      }
      tx.insert(gigMessages)
        .values({ id: uid("msg"), gigId, senderId, body: body.trim() })
        .run();
      return { ok: true, id: gigId };
    });
  } catch (error) {
    return resultError(error);
  }
}

export interface CheckoutResult {
  ok: boolean;
  reason?: string;
  mode: "live" | "mock";
  reference?: string;
  authorizationUrl?: string;
}

/** Start or reuse a checkout. No ledger row is written until confirmation. */
export async function createCheckout(
  gigId: string,
  buyerId: string,
): Promise<CheckoutResult> {
  try {
    const intent = db.transaction((tx) => {
      const gig = tx.select().from(gigs).where(eq(gigs.id, gigId)).get();
      if (!gig) fail("gig-not-found");
      if (gig.buyerId !== buyerId) fail("not-owner");
      if (gig.status !== "PENDING_PAYMENT") fail("gig-not-awaiting-payment");
      if (!gig.workerId) fail("no-worker-assigned");
      const existing = tx
        .select()
        .from(paymentIntents)
        .where(
          and(eq(paymentIntents.gigId, gigId), eq(paymentIntents.status, "PENDING")),
        )
        .get();
      if (existing) return { gig, intent: existing };
      const confirmed = tx
        .select()
        .from(escrowTransactions)
        .where(
          and(
            eq(escrowTransactions.gigId, gigId),
            eq(escrowTransactions.type, "PAYSTACK_DEPOSIT"),
            eq(escrowTransactions.status, "CONFIRMED"),
          ),
        )
        .get();
      if (confirmed) fail("deposit-already-confirmed");
      const created = {
        id: uid("pay"),
        gigId,
        buyerId,
        reference: buildReference(),
        amountCents: gig.totalChargeCents,
        status: "PENDING" as const,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      tx.insert(paymentIntents).values(created).run();
      return { gig, intent: created };
    });

    if (!isLivePayments()) {
      return { ok: true, mode: "mock", reference: intent.intent.reference };
    }
    const buyer = db.select().from(users).where(eq(users.id, buyerId)).get();
    if (!buyer) return { ok: false, reason: "buyer-not-found", mode: "live" };
    const result = await initializeTransaction({
      reference: intent.intent.reference,
      email: buyer.email,
      amountCents: intent.intent.amountCents,
      metadata: { gigId, buyerId },
    });
    if (!result.ok) {
      return { ok: false, reason: result.message ?? "checkout-failed", mode: "live" };
    }
    return {
      ok: true,
      mode: "live",
      reference: intent.intent.reference,
      authorizationUrl: result.authorizationUrl,
    };
  } catch (error) {
    const domain = domainErrorResult(error);
    return {
      ok: false,
      reason: domain?.reason ?? "checkout-failed",
      mode: isLivePayments() ? "live" : "mock",
    };
  }
}
