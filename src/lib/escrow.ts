import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  escrowTransactions,
  gigs,
  paymentIntents,
  payouts,
  workerProfiles,
} from "@/lib/db/schema";
import { uid } from "@/lib/utils";
import type { Role } from "@/lib/config";
import { DomainError, domainErrorResult, fail } from "@/lib/domain";

export interface EscrowResult {
  ok: boolean;
  reason?: string;
  gigId?: string;
  payoutId?: string;
}

export interface EscrowActor {
  id: string;
  role: Role;
  pin?: string;
}

/**
 * Confirm a Paystack deposit exactly once.
 *
 * The mutable checkout state is in paymentIntents; the financial ledger row is
 * inserted only after all checks pass. Both the webhook and dev mock use this
 * function, and the UNIQUE reference plus transaction make retries safe.
 */
export function confirmDeposit(
  reference: string,
  expected?: { gigId?: string; amountCents?: number },
): EscrowResult {
  try {
    return db.transaction((tx) => {
      const intent = tx
        .select()
        .from(paymentIntents)
        .where(eq(paymentIntents.reference, reference))
        .get();

      if (!intent) {
        // This also makes a retry safe if an older/ledger-only row exists.
        const existing = tx
          .select()
          .from(escrowTransactions)
          .where(eq(escrowTransactions.paystackReference, reference))
          .get();
        if (existing?.type === "PAYSTACK_DEPOSIT" && existing.status === "CONFIRMED") {
          return { ok: true, gigId: existing.gigId ?? undefined };
        }
        fail("unknown-reference");
      }

      if (expected?.gigId && intent.gigId !== expected.gigId) {
        fail("reference-mismatch");
      }
      if (
        expected?.amountCents !== undefined &&
        intent.amountCents !== expected.amountCents
      ) {
        fail("amount-mismatch");
      }

      if (intent.status === "CONFIRMED") {
        return { ok: true, gigId: intent.gigId };
      }
      if (intent.status !== "PENDING") fail("deposit-not-pending");

      const gig = tx.select().from(gigs).where(eq(gigs.id, intent.gigId)).get();
      if (!gig) fail("gig-not-found");
      if (gig.buyerId !== intent.buyerId) fail("reference-mismatch");
      if (gig.status !== "PENDING_PAYMENT") fail("gig-not-awaiting-payment");
      if (!gig.workerId) fail("no-worker-assigned");
      if (gig.totalChargeCents !== intent.amountCents) fail("amount-mismatch");

      const worker = tx
        .select()
        .from(workerProfiles)
        .where(eq(workerProfiles.userId, gig.workerId))
        .get();
      if (!worker) fail("worker-not-found");

      // Insert first: the unique reference is the idempotency guard.
      tx.insert(escrowTransactions)
        .values({
          id: uid("txn"),
          gigId: gig.id,
          userId: gig.buyerId,
          type: "PAYSTACK_DEPOSIT",
          amountCents: intent.amountCents,
          paystackReference: reference,
          status: "CONFIRMED",
        })
        .run();

      const intentUpdate = tx
        .update(paymentIntents)
        .set({ status: "CONFIRMED", updatedAt: new Date() })
        .where(
          and(
            eq(paymentIntents.id, intent.id),
            eq(paymentIntents.status, "PENDING"),
          ),
        )
        .run();
      if (intentUpdate.changes !== 1) fail("deposit-not-pending");

      const gigUpdate = tx
        .update(gigs)
        .set({ status: "FUNDED_ESCROW", updatedAt: new Date() })
        .where(
          and(eq(gigs.id, gig.id), eq(gigs.status, "PENDING_PAYMENT")),
        )
        .run();
      if (gigUpdate.changes !== 1) fail("gig-not-awaiting-payment");

      tx.update(workerProfiles)
        .set({
          pendingEscrowCents: sql`${workerProfiles.pendingEscrowCents} + ${gig.workerPayoutCents}`,
          updatedAt: new Date(),
        })
        .where(eq(workerProfiles.userId, gig.workerId))
        .run();

      return { ok: true, gigId: gig.id };
    });
  } catch (error) {
    return domainErrorResult(error) ?? (() => { throw error; })();
  }
}

/**
 * Atomically release escrow to the worker.
 *
 * The actor and expected state are checked inside the transaction. The gig
 * update is conditional, so two simultaneous PIN/approval requests cannot both
 * pay out. ESCROW_RELEASE and PLATFORM_FEE are appended in the same transaction.
 */
export function releaseEscrow(
  gigId: string,
  mode: "PIN" | "BUYER_APPROVE" | "ADMIN",
  actor: EscrowActor,
): EscrowResult {
  try {
    return db.transaction((tx) => {
      const gig = tx.select().from(gigs).where(eq(gigs.id, gigId)).get();
      if (!gig) fail("gig-not-found");
      if (!gig.workerId) fail("no-worker-assigned");

      const expectedStatus =
        mode === "ADMIN" ? "DISPUTED" : "IN_PROGRESS";
      if (gig.status !== expectedStatus) {
        fail(mode === "ADMIN" ? "gig-not-disputed" : "gig-not-in-progress");
      }

      if (mode === "PIN") {
        if (actor.role !== "WORKER" || actor.id !== gig.workerId) {
          fail("not-assigned");
        }
        if (!actor.pin || actor.pin !== gig.completionPin) fail("invalid-pin");
      } else if (mode === "BUYER_APPROVE") {
        if (actor.role !== "BUYER" || actor.id !== gig.buyerId) {
          fail("not-owner");
        }
      } else if (actor.role !== "ADMIN") {
        fail("not-admin");
      }

      const worker = tx
        .select()
        .from(workerProfiles)
        .where(eq(workerProfiles.userId, gig.workerId))
        .get();
      if (!worker) fail("worker-not-found");
      if (worker.verificationStatus !== "VERIFIED") fail("worker-not-verified");
      if (worker.pendingEscrowCents < gig.workerPayoutCents) {
        fail("insufficient-escrow");
      }

      const gigUpdate = tx
        .update(gigs)
        .set({ status: "COMPLETED", updatedAt: new Date() })
        .where(and(eq(gigs.id, gig.id), eq(gigs.status, expectedStatus)))
        .run();
      if (gigUpdate.changes !== 1) fail("gig-state-changed");

      const walletUpdate = tx
        .update(workerProfiles)
        .set({
          walletBalanceCents: sql`${workerProfiles.walletBalanceCents} + ${gig.workerPayoutCents}`,
          pendingEscrowCents: sql`${workerProfiles.pendingEscrowCents} - ${gig.workerPayoutCents}`,
          completedGigsCount: sql`${workerProfiles.completedGigsCount} + 1`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(workerProfiles.userId, gig.workerId),
            sql`${workerProfiles.pendingEscrowCents} >= ${gig.workerPayoutCents}`,
          ),
        )
        .run();
      if (walletUpdate.changes !== 1) fail("insufficient-escrow");

      tx.insert(escrowTransactions)
        .values([
          {
            id: uid("txn"),
            gigId,
            userId: gig.workerId,
            type: "ESCROW_RELEASE",
            amountCents: gig.workerPayoutCents,
            paystackReference: null,
            status: "CONFIRMED",
          },
          {
            id: uid("txn"),
            gigId,
            userId: null,
            type: "PLATFORM_FEE",
            amountCents: gig.platformFeeCents,
            paystackReference: null,
            status: "CONFIRMED",
          },
        ])
        .run();

      return { ok: true, gigId };
    });
  } catch (error) {
    return domainErrorResult(error) ?? (() => { throw error; })();
  }
}

/** Admin dispute resolution: refund the buyer and close the gig. */
export function refundGig(gigId: string, actor: EscrowActor): EscrowResult {
  try {
    return db.transaction((tx) => {
      if (actor.role !== "ADMIN") fail("not-admin");
      const gig = tx.select().from(gigs).where(eq(gigs.id, gigId)).get();
      if (!gig) fail("gig-not-found");
      if (gig.status !== "DISPUTED") fail("gig-not-disputed");

      const deposit = tx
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
      if (!deposit) fail("no-confirmed-deposit");

      const update = tx
        .update(gigs)
        .set({ status: "CANCELLED", updatedAt: new Date() })
        .where(and(eq(gigs.id, gig.id), eq(gigs.status, "DISPUTED")))
        .run();
      if (update.changes !== 1) fail("gig-state-changed");

      if (gig.workerId) {
        const worker = tx
          .select()
          .from(workerProfiles)
          .where(eq(workerProfiles.userId, gig.workerId))
          .get();
        if (!worker || worker.pendingEscrowCents < gig.workerPayoutCents) {
          fail("insufficient-escrow");
        }
        const escrowUpdate = tx.update(workerProfiles)
          .set({
            pendingEscrowCents: sql`${workerProfiles.pendingEscrowCents} - ${gig.workerPayoutCents}`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(workerProfiles.userId, gig.workerId),
              sql`${workerProfiles.pendingEscrowCents} >= ${gig.workerPayoutCents}`,
            ),
          )
          .run();
        if (escrowUpdate.changes !== 1) fail("insufficient-escrow");
      }

      tx.insert(escrowTransactions)
        .values({
          id: uid("txn"),
          gigId,
          userId: gig.buyerId,
          type: "REFUND",
          amountCents: gig.totalChargeCents,
          paystackReference: null,
          status: "CONFIRMED",
        })
        .run();

      return { ok: true, gigId };
    });
  } catch (error) {
    return domainErrorResult(error) ?? (() => { throw error; })();
  }
}

/** Worker requests an EFT payout from their available wallet balance. */
export function requestPayout(
  workerId: string,
  amountCents: number,
): EscrowResult {
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return { ok: false, reason: "invalid-amount" };
  }
  try {
    return db.transaction((tx) => {
      const profile = tx
        .select()
        .from(workerProfiles)
        .where(eq(workerProfiles.userId, workerId))
        .get();
      if (!profile) fail("worker-not-found");
      if (profile.walletBalanceCents < amountCents) fail("insufficient-balance");

      const debit = tx
        .update(workerProfiles)
        .set({
          walletBalanceCents: sql`${workerProfiles.walletBalanceCents} - ${amountCents}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(workerProfiles.userId, workerId),
            sql`${workerProfiles.walletBalanceCents} >= ${amountCents}`,
          ),
        )
        .run();
      if (debit.changes !== 1) fail("insufficient-balance");

      const payoutId = uid("po");
      tx.insert(payouts)
        .values({ id: payoutId, workerId, amountCents, status: "PENDING" })
        .run();
      tx.insert(escrowTransactions)
        .values({
          id: uid("txn"),
          gigId: null,
          userId: workerId,
          type: "PAYOUT_REQUEST",
          amountCents,
          paystackReference: null,
          status: "CONFIRMED",
        })
        .run();

      return { ok: true, payoutId };
    });
  } catch (error) {
    return domainErrorResult(error) ?? (() => { throw error; })();
  }
}

/** Admin marks a payout as paid via EFT. */
export function markPayoutPaid(
  payoutId: string,
  eftReference: string,
  actor: EscrowActor,
): EscrowResult {
  try {
    return db.transaction((tx) => {
      if (actor.role !== "ADMIN") fail("not-admin");
      if (!eftReference.trim()) fail("eft-reference-required");
      const payout = tx.select().from(payouts).where(eq(payouts.id, payoutId)).get();
      if (!payout) fail("payout-not-found");
      if (payout.status !== "PENDING") fail("not-pending");

      const update = tx
        .update(payouts)
        .set({ status: "PAID", eftReference: eftReference.trim(), paidAt: new Date() })
        .where(and(eq(payouts.id, payout.id), eq(payouts.status, "PENDING")))
        .run();
      if (update.changes !== 1) fail("not-pending");

      tx.insert(escrowTransactions)
        .values({
          id: uid("txn"),
          gigId: null,
          userId: payout.workerId,
          type: "PAYOUT_COMPLETED",
          amountCents: payout.amountCents,
          paystackReference: null,
          status: "CONFIRMED",
        })
        .run();
      return { ok: true, payoutId };
    });
  } catch (error) {
    return domainErrorResult(error) ?? (() => { throw error; })();
  }
}

/** Admin rejects a payout; the amount returns to the worker wallet. */
export function rejectPayout(payoutId: string, actor: EscrowActor): EscrowResult {
  try {
    return db.transaction((tx) => {
      if (actor.role !== "ADMIN") fail("not-admin");
      const payout = tx.select().from(payouts).where(eq(payouts.id, payoutId)).get();
      if (!payout) fail("payout-not-found");
      if (payout.status !== "PENDING") fail("not-pending");

      const update = tx
        .update(payouts)
        .set({ status: "REJECTED", paidAt: new Date() })
        .where(and(eq(payouts.id, payout.id), eq(payouts.status, "PENDING")))
        .run();
      if (update.changes !== 1) fail("not-pending");

      tx.update(workerProfiles)
        .set({
          walletBalanceCents: sql`${workerProfiles.walletBalanceCents} + ${payout.amountCents}`,
          updatedAt: new Date(),
        })
        .where(eq(workerProfiles.userId, payout.workerId))
        .run();
      tx.insert(escrowTransactions)
        .values({
          id: uid("txn"),
          gigId: null,
          userId: payout.workerId,
          type: "PAYOUT_REQUEST",
          amountCents: -payout.amountCents,
          paystackReference: null,
          status: "CONFIRMED",
        })
        .run();
      return { ok: true, payoutId };
    });
  } catch (error) {
    return domainErrorResult(error) ?? (() => { throw error; })();
  }
}
