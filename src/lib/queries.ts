import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  escrowTransactions,
  gigApplications,
  gigMessages,
  gigs,
  paymentIntents,
  payouts,
  reviews,
  uploads,
  users,
  workerProfiles,
} from "@/lib/db/schema";
import type { GigStatus, Role, VerificationStatus } from "@/lib/config";
import type { SessionUser } from "@/lib/auth/session";

export function workerDisplayName(fullName: string | null | undefined): string {
  if (!fullName) return "Worker";
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  const first = parts[0];
  const last = parts[parts.length - 1];
  return `${first} ${last[0]}.`;
}

const publicGigColumns = {
  id: gigs.id,
  buyerId: gigs.buyerId,
  workerId: gigs.workerId,
  title: gigs.title,
  category: gigs.category,
  description: gigs.description,
  suburb: gigs.suburb,
  scheduledAt: gigs.scheduledAt,
  durationHours: gigs.durationHours,
  workerPayoutCents: gigs.workerPayoutCents,
  platformFeeCents: gigs.platformFeeCents,
  totalChargeCents: gigs.totalChargeCents,
  status: gigs.status,
  createdAt: gigs.createdAt,
  updatedAt: gigs.updatedAt,
} as const;

export interface GigListItem {
  id: string;
  buyerId: string;
  workerId: string | null;
  title: string;
  category: string;
  description: string;
  suburb: string;
  scheduledAt: Date | null;
  durationHours: number;
  workerPayoutCents: number;
  platformFeeCents: number;
  totalChargeCents: number;
  status: GigStatus;
  createdAt: Date;
  updatedAt: Date;
  workerName: string | null;
  applicationCount: number;
}

type GigListRow = Omit<GigListItem, "workerName" | "applicationCount">;

function toListItem(
  row: GigListRow,
  workerName: string | null,
  applicationCount = 0,
): GigListItem {
  return {
    id: row.id,
    buyerId: row.buyerId,
    workerId: row.workerId,
    title: row.title,
    category: row.category,
    description: row.description,
    suburb: row.suburb,
    scheduledAt: row.scheduledAt,
    durationHours: row.durationHours,
    workerPayoutCents: row.workerPayoutCents,
    platformFeeCents: row.platformFeeCents,
    totalChargeCents: row.totalChargeCents,
    status: row.status as GigStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    workerName: row.workerId ? workerDisplayName(workerName) : null,
    applicationCount,
  };
}

/** Public lists deliberately select no address, phone, PIN, or proof fields. */
export function listOpenGigs(filter?: {
  suburb?: string;
  category?: string;
}): GigListItem[] {
  const conditions = [eq(gigs.status, "OPEN")];
  if (filter?.suburb) {
    conditions.push(sql`lower(${gigs.suburb}) = lower(${filter.suburb})`);
  }
  if (filter?.category) conditions.push(eq(gigs.category, filter.category));
  const rows = db
    .select({ ...publicGigColumns, workerName: users.fullName })
    .from(gigs)
    .leftJoin(users, eq(users.id, gigs.workerId))
    .where(and(...conditions))
    .orderBy(desc(gigs.createdAt))
    .all();
  const counts = db
    .select({ gigId: gigApplications.gigId, count: sql<number>`count(*)` })
    .from(gigApplications)
    .where(eq(gigApplications.status, "PENDING"))
    .groupBy(gigApplications.gigId)
    .all();
  const countMap = new Map(counts.map((row) => [row.gigId, Number(row.count)]));
  return rows.map((row) =>
    toListItem(row, row.workerName, countMap.get(row.id) ?? 0),
  );
}

export function getGigRow(gigId: string) {
  return db.select().from(gigs).where(eq(gigs.id, gigId)).get();
}

export interface GigDetail extends GigListItem {
  address: string | null;
  completionPin: string | null;
  proofPhotoUrl: string | null;
  buyerName: string | null;
  buyerPhone: string | null;
  workerVerificationStatus: VerificationStatus | null;
  workerCompletedGigsCount: number;
  workerAvgRatingCents: number | null;
  workerProfilePhotoUrl: string | null;
}

function canSeeDealRoom(status: GigStatus): boolean {
  return ["FUNDED_ESCROW", "IN_PROGRESS", "DISPUTED", "COMPLETED"].includes(
    status,
  );
}

/** Return a gig with field-level privacy for the current viewer. */
export function getGigDetail(gigId: string, viewer: SessionUser): GigDetail | null {
  const gig = db.select().from(gigs).where(eq(gigs.id, gigId)).get();
  if (!gig) return null;
  const buyer = db.select().from(users).where(eq(users.id, gig.buyerId)).get();
  const worker = gig.workerId
    ? db.select().from(users).where(eq(users.id, gig.workerId)).get()
    : null;
  const profile = gig.workerId
    ? db
        .select()
        .from(workerProfiles)
        .where(eq(workerProfiles.userId, gig.workerId))
        .get()
    : null;
  const isBuyer = viewer.id === gig.buyerId;
  const isWorker = viewer.id === gig.workerId;
  const isAdmin = viewer.role === "ADMIN";
  const funded = canSeeDealRoom(gig.status);
  const canSeeAddress = isBuyer || isAdmin || (isWorker && funded);
  const canSeeBuyerPhone = isBuyer || isAdmin || (isWorker && funded);
  const canSeeProof = isBuyer || (isWorker && funded) || isAdmin;
  const base = toListItem(gig, worker?.fullName ?? null);
  return {
    ...base,
    address: canSeeAddress ? gig.address : null,
    completionPin: isBuyer ? gig.completionPin : null,
    proofPhotoUrl: canSeeProof ? gig.proofPhotoUrl : null,
    buyerName:
      isBuyer || isAdmin || (isWorker && funded) ? buyer?.fullName ?? null : null,
    buyerPhone: canSeeBuyerPhone ? buyer?.phone ?? null : null,
    workerVerificationStatus: profile?.verificationStatus ?? null,
    workerCompletedGigsCount: profile?.completedGigsCount ?? 0,
    workerAvgRatingCents: profile?.avgRatingCents ?? null,
    workerProfilePhotoUrl: profile?.profilePhotoUrl ?? null,
  };
}

export function listGigsForBuyer(buyerId: string, viewer: SessionUser): GigDetail[] {
  if (viewer.id !== buyerId && viewer.role !== "ADMIN") return [];
  const rows = db
    .select()
    .from(gigs)
    .where(eq(gigs.buyerId, buyerId))
    .orderBy(desc(gigs.createdAt))
    .all();
  return rows.flatMap((gig) => {
    const detail = getGigDetail(gig.id, viewer);
    return detail ? [detail] : [];
  });
}

export function listGigsForWorker(workerId: string, viewer: SessionUser): GigDetail[] {
  if (viewer.id !== workerId && viewer.role !== "ADMIN") return [];
  const rows = db
    .select()
    .from(gigs)
    .where(eq(gigs.workerId, workerId))
    .orderBy(desc(gigs.createdAt))
    .all();
  return rows.flatMap((gig) => {
    const detail = getGigDetail(gig.id, viewer);
    return detail ? [detail] : [];
  });
}

export interface ApplicationWithWorker {
  id: string;
  gigId: string;
  workerId: string;
  note: string | null;
  status: "PENDING" | "ACCEPTED" | "DECLINED";
  createdAt: Date;
  workerName: string;
  suburb: string | null;
  city: string | null;
  verificationStatus: VerificationStatus;
  completedGigsCount: number;
  avgRatingCents: number | null;
  profilePhotoUrl: string | null;
}

export function listApplicationsForGig(
  gigId: string,
  viewer: SessionUser,
): ApplicationWithWorker[] {
  const gig = getGigRow(gigId);
  if (!gig || (gig.buyerId !== viewer.id && viewer.role !== "ADMIN")) return [];
  const rows = db
    .select({
      id: gigApplications.id,
      gigId: gigApplications.gigId,
      workerId: gigApplications.workerId,
      note: gigApplications.note,
      status: gigApplications.status,
      createdAt: gigApplications.createdAt,
      fullName: users.fullName,
      suburb: workerProfiles.suburb,
      city: workerProfiles.city,
      verificationStatus: workerProfiles.verificationStatus,
      completedGigsCount: workerProfiles.completedGigsCount,
      avgRatingCents: workerProfiles.avgRatingCents,
      profilePhotoUrl: workerProfiles.profilePhotoUrl,
    })
    .from(gigApplications)
    .innerJoin(users, eq(users.id, gigApplications.workerId))
    .leftJoin(workerProfiles, eq(workerProfiles.userId, gigApplications.workerId))
    .where(eq(gigApplications.gigId, gigId))
    .orderBy(desc(gigApplications.createdAt))
    .all();
  return rows.map((row) => ({
    id: row.id,
    gigId: row.gigId,
    workerId: row.workerId,
    note: row.note,
    status: row.status,
    createdAt: row.createdAt,
    workerName: workerDisplayName(row.fullName),
    suburb: row.suburb,
    city: row.city,
    verificationStatus: row.verificationStatus ?? "PENDING",
    completedGigsCount: row.completedGigsCount ?? 0,
    avgRatingCents: row.avgRatingCents ?? null,
    profilePhotoUrl: row.profilePhotoUrl,
  }));
}

export function listApplicationsByWorker(
  workerId: string,
  viewer: SessionUser,
) {
  if (viewer.id !== workerId && viewer.role !== "ADMIN") return [];
  return db
    .select({
      id: gigApplications.id,
      gigId: gigApplications.gigId,
      note: gigApplications.note,
      status: gigApplications.status,
      createdAt: gigApplications.createdAt,
      gigTitle: gigs.title,
      suburb: gigs.suburb,
      category: gigs.category,
      workerPayoutCents: gigs.workerPayoutCents,
      gigStatus: gigs.status,
    })
    .from(gigApplications)
    .innerJoin(gigs, eq(gigs.id, gigApplications.gigId))
    .where(eq(gigApplications.workerId, workerId))
    .orderBy(desc(gigApplications.createdAt))
    .all();
}

export interface PublicWorker {
  userId: string;
  displayName: string;
  suburb: string | null;
  city: string | null;
  bio: string | null;
  categories: string[];
  verificationStatus: VerificationStatus;
  completedGigsCount: number;
  avgRatingCents: number | null;
  profilePhotoUrl: string | null;
}

export function listPublicWorkers(): PublicWorker[] {
  const rows = db
    .select({
      userId: users.id,
      fullName: users.fullName,
      suburb: workerProfiles.suburb,
      city: workerProfiles.city,
      bio: workerProfiles.bio,
      categories: workerProfiles.categories,
      verificationStatus: workerProfiles.verificationStatus,
      completedGigsCount: workerProfiles.completedGigsCount,
      avgRatingCents: workerProfiles.avgRatingCents,
      profilePhotoUrl: workerProfiles.profilePhotoUrl,
    })
    .from(workerProfiles)
    .innerJoin(users, eq(users.id, workerProfiles.userId))
    .where(eq(workerProfiles.verificationStatus, "VERIFIED"))
    .orderBy(desc(workerProfiles.completedGigsCount))
    .all();
  return rows.map((row) => ({
    userId: row.userId,
    displayName: workerDisplayName(row.fullName),
    suburb: row.suburb,
    city: row.city,
    bio: row.bio,
    categories: row.categories ? safeParseCategories(row.categories) : [],
    verificationStatus: row.verificationStatus,
    completedGigsCount: row.completedGigsCount,
    avgRatingCents: row.avgRatingCents,
    profilePhotoUrl: row.profilePhotoUrl,
  }));
}

function safeParseCategories(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function getWorkerProfileForViewer(workerId: string, viewer: SessionUser) {
  if (viewer.id !== workerId && viewer.role !== "ADMIN") return null;
  return db
    .select({
      profile: workerProfiles,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
    })
    .from(workerProfiles)
    .innerJoin(users, eq(users.id, workerProfiles.userId))
    .where(eq(workerProfiles.userId, workerId))
    .get();
}

export function getReviewForGig(gigId: string, viewer: SessionUser) {
  const gig = getGigRow(gigId);
  if (!gig || (gig.buyerId !== viewer.id && gig.workerId !== viewer.id && viewer.role !== "ADMIN")) {
    return null;
  }
  return db.select().from(reviews).where(eq(reviews.gigId, gigId)).get() ?? null;
}

export function getPaymentIntentForBuyer(
  gigId: string,
  reference: string,
  viewer: SessionUser,
) {
  if (viewer.role !== "BUYER") return null;
  const gig = getGigRow(gigId);
  if (!gig || gig.buyerId !== viewer.id) return null;
  return (
    db
      .select()
      .from(paymentIntents)
      .where(
        and(
          eq(paymentIntents.gigId, gigId),
          eq(paymentIntents.reference, reference),
          eq(paymentIntents.buyerId, viewer.id),
        ),
      )
      .get() ?? null
  );
}

export function listGigMessages(gigId: string, viewer: SessionUser) {
  const gig = getGigRow(gigId);
  if (!gig) return [];
  const participant = gig.buyerId === viewer.id || gig.workerId === viewer.id;
  if (!participant && viewer.role !== "ADMIN") return [];
  if (!canSeeDealRoom(gig.status) && viewer.role !== "ADMIN") return [];
  return db
    .select({
      id: gigMessages.id,
      gigId: gigMessages.gigId,
      senderId: gigMessages.senderId,
      body: gigMessages.body,
      createdAt: gigMessages.createdAt,
      senderName: users.fullName,
    })
    .from(gigMessages)
    .innerJoin(users, eq(users.id, gigMessages.senderId))
    .where(eq(gigMessages.gigId, gigId))
    .orderBy(gigMessages.createdAt)
    .all();
}

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

function assertAdmin(viewer: SessionUser): void {
  if (viewer.role !== "ADMIN") throw new Error("Forbidden");
}

export interface AdminStats {
  totalEscrowHeldCents: number;
  completedGigs: number;
  platformFeesEarnedCents: number;
  openGigs: number;
  disputedGigs: number;
  pendingVerifications: number;
  pendingPayouts: number;
}

export function getAdminStats(viewer: SessionUser): AdminStats {
  assertAdmin(viewer);
  const ledger = db
    .select({
      type: escrowTransactions.type,
      total: sql<number>`coalesce(sum(${escrowTransactions.amountCents}), 0)`,
    })
    .from(escrowTransactions)
    .where(eq(escrowTransactions.status, "CONFIRMED"))
    .groupBy(escrowTransactions.type)
    .all();
  const byType = new Map(ledger.map((row) => [row.type, Number(row.total)]));
  const deposits = byType.get("PAYSTACK_DEPOSIT") ?? 0;
  const releases = byType.get("ESCROW_RELEASE") ?? 0;
  const fees = byType.get("PLATFORM_FEE") ?? 0;
  const refunds = byType.get("REFUND") ?? 0;
  const count = (status: GigStatus) =>
    Number(
      db
        .select({ count: sql<number>`count(*)` })
        .from(gigs)
        .where(eq(gigs.status, status))
        .get()?.count ?? 0,
    );
  const pendingVerifications = Number(
    db
      .select({ count: sql<number>`count(*)` })
      .from(workerProfiles)
      .where(eq(workerProfiles.verificationStatus, "PENDING"))
      .get()?.count ?? 0,
  );
  const pendingPayouts = Number(
    db
      .select({ count: sql<number>`count(*)` })
      .from(payouts)
      .where(eq(payouts.status, "PENDING"))
      .get()?.count ?? 0,
  );
  return {
    // Payouts are wallet withdrawals, not escrow still held by the platform.
    totalEscrowHeldCents: Math.max(0, deposits - releases - fees - refunds),
    completedGigs: count("COMPLETED"),
    platformFeesEarnedCents: fees,
    openGigs: count("OPEN"),
    disputedGigs: count("DISPUTED"),
    pendingVerifications,
    pendingPayouts,
  };
}

export function listVerificationQueue(
  viewer: SessionUser,
  status?: VerificationStatus,
) {
  assertAdmin(viewer);
  const conditions = status ? [eq(workerProfiles.verificationStatus, status)] : [];
  return db
    .select({
      userId: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      suburb: workerProfiles.suburb,
      city: workerProfiles.city,
      idNumberLast4: workerProfiles.idNumberLast4,
      idDocUrl: workerProfiles.idDocUrl,
      profilePhotoUrl: workerProfiles.profilePhotoUrl,
      verificationStatus: workerProfiles.verificationStatus,
      verificationNotes: workerProfiles.verificationNotes,
      createdAt: workerProfiles.createdAt,
    })
    .from(workerProfiles)
    .innerJoin(users, eq(users.id, workerProfiles.userId))
    .where(and(...conditions))
    .orderBy(desc(workerProfiles.createdAt))
    .all();
}

export function listDisputedGigs(viewer: SessionUser) {
  assertAdmin(viewer);
  return db
    .select({
      id: gigs.id,
      title: gigs.title,
      category: gigs.category,
      description: gigs.description,
      suburb: gigs.suburb,
      address: gigs.address,
      totalChargeCents: gigs.totalChargeCents,
      workerPayoutCents: gigs.workerPayoutCents,
      platformFeeCents: gigs.platformFeeCents,
      proofPhotoUrl: gigs.proofPhotoUrl,
      status: gigs.status,
      createdAt: gigs.createdAt,
      buyerName: users.fullName,
      buyerPhone: users.phone,
      workerName: sql<string | null>`(select full_name from users where users.id = ${gigs.workerId})`,
      workerPhone: sql<string | null>`(select phone from users where users.id = ${gigs.workerId})`,
    })
    .from(gigs)
    .innerJoin(users, eq(users.id, gigs.buyerId))
    .where(eq(gigs.status, "DISPUTED"))
    .orderBy(desc(gigs.createdAt))
    .all();
}

export function listPayouts(
  viewer: SessionUser,
  status?: "PENDING" | "PAID" | "REJECTED",
) {
  assertAdmin(viewer);
  const conditions = status ? [eq(payouts.status, status)] : [];
  return db
    .select({
      id: payouts.id,
      workerId: payouts.workerId,
      amountCents: payouts.amountCents,
      status: payouts.status,
      eftReference: payouts.eftReference,
      createdAt: payouts.createdAt,
      paidAt: payouts.paidAt,
      fullName: users.fullName,
      email: users.email,
      bankName: workerProfiles.bankName,
      bankAccountNumber: workerProfiles.bankAccountNumber,
      bankBranchCode: workerProfiles.bankBranchCode,
    })
    .from(payouts)
    .innerJoin(users, eq(users.id, payouts.workerId))
    .leftJoin(workerProfiles, eq(workerProfiles.userId, payouts.workerId))
    .where(and(...conditions))
    .orderBy(desc(payouts.createdAt))
    .all();
}

export function listLedger(viewer: SessionUser, limit = 100) {
  assertAdmin(viewer);
  return db
    .select()
    .from(escrowTransactions)
    .orderBy(desc(escrowTransactions.createdAt))
    .limit(limit)
    .all();
}

export function listAllGigs(viewer: SessionUser) {
  assertAdmin(viewer);
  return db
    .select({
      id: gigs.id,
      title: gigs.title,
      category: gigs.category,
      suburb: gigs.suburb,
      status: gigs.status,
      totalChargeCents: gigs.totalChargeCents,
      createdAt: gigs.createdAt,
    })
    .from(gigs)
    .orderBy(desc(gigs.createdAt))
    .all();
}

export function listActiveEscrowGigs(viewer: SessionUser) {
  assertAdmin(viewer);
  return db
    .select()
    .from(gigs)
    .where(inArray(gigs.status, ["FUNDED_ESCROW", "IN_PROGRESS", "DISPUTED"]))
    .orderBy(desc(gigs.createdAt))
    .all();
}

export function getUploadForViewer(uploadId: string, viewer: SessionUser | null) {
  const upload = db.select().from(uploads).where(eq(uploads.id, uploadId)).get();
  if (!upload) return null;
  if (upload.kind === "PROFILE_PHOTO") return upload;
  if (!viewer) return null;
  if (viewer.role === "ADMIN" || upload.ownerId === viewer.id) return upload;
  if (upload.kind === "PROOF_PHOTO" && upload.gigId) {
    const gig = getGigRow(upload.gigId);
    if (gig && (gig.buyerId === viewer.id || gig.workerId === viewer.id)) {
      return upload;
    }
  }
  return null;
}

export type { Role };
