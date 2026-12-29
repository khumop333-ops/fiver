export const APP_NAME = process.env.APP_NAME ?? "ShiftSA";

export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

/**
 * Platform fee charged to the buyer. The rate is represented in basis points
 * so all financial calculations can use integer arithmetic.
 */
export const PLATFORM_FEE_BPS = 1_000; // 10%
export const PLATFORM_FEE_RATE = PLATFORM_FEE_BPS / 10_000;

/** Compute the platform fee (in integer ZAR cents) for a worker payout. */
export function platformFeeCents(workerPayoutCents: number): number {
  if (!Number.isSafeInteger(workerPayoutCents) || workerPayoutCents < 0) {
    throw new Error("Worker payout must be a non-negative integer number of cents");
  }
  // Round to the nearest cent using integer basis-point arithmetic.
  return Math.floor(
    (workerPayoutCents * PLATFORM_FEE_BPS + 5_000) / 10_000,
  );
}

/** Service categories (swap these labels to target a different vertical). */
export const CATEGORIES = [
  "Event Setup & Helpers",
  "Retail Micro-Shifts",
  "Appliance Repair",
  "Cleaning",
  "Gardening & Outdoor",
  "Moving & Logistics",
] as const;

export type Category = (typeof CATEGORIES)[number];

/** Default vertical label used across the marketing pages. */
export const DEFAULT_VERTICAL = "Event Setup & Helpers";

export const GIG_STATUSES = [
  "OPEN",
  "PENDING_PAYMENT",
  "FUNDED_ESCROW",
  "IN_PROGRESS",
  "COMPLETED",
  "DISPUTED",
  "CANCELLED",
] as const;

export type GigStatus = (typeof GIG_STATUSES)[number];

export const VERIFICATION_STATUSES = [
  "PENDING",
  "VERIFIED",
  "REJECTED",
] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const APPLICATION_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "DECLINED",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const ESCROW_TYPES = [
  "PAYSTACK_DEPOSIT",
  "ESCROW_RELEASE",
  "PLATFORM_FEE",
  "PAYOUT_REQUEST",
  "PAYOUT_COMPLETED",
  "REFUND",
] as const;

export type EscrowType = (typeof ESCROW_TYPES)[number];

export const LEDGER_STATUSES = ["PENDING", "CONFIRMED", "FAILED"] as const;

export type LedgerStatus = (typeof LEDGER_STATUSES)[number];

export const PAYOUT_STATUSES = ["PENDING", "PAID", "REJECTED"] as const;

export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];

export type Role = "BUYER" | "WORKER" | "ADMIN";

/**
 * Escrow state machine (ported from the DZHub escrow reference).
 * OPEN -> PENDING_PAYMENT -> FUNDED_ESCROW -> IN_PROGRESS -> COMPLETED
 *                                   \-> DISPUTED (resolved to COMPLETED or CANCELLED)
 * Any pre-funding state may be CANCELLED.
 */
export const GIG_TRANSITIONS: Record<GigStatus, GigStatus[]> = {
  OPEN: ["PENDING_PAYMENT", "CANCELLED"],
  PENDING_PAYMENT: ["FUNDED_ESCROW", "CANCELLED"],
  FUNDED_ESCROW: ["IN_PROGRESS", "DISPUTED", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "DISPUTED", "CANCELLED"],
  COMPLETED: [],
  DISPUTED: ["COMPLETED", "CANCELLED"],
  CANCELLED: [],
};
