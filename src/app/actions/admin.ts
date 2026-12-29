"use server";

import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { workerProfiles } from "@/lib/db/schema";
import {
  markPayoutPaid,
  releaseEscrow,
  rejectPayout,
  refundGig,
} from "@/lib/escrow";
import {
  adminDisputeSchema,
  adminPayoutSchema,
  adminVerificationSchema,
} from "@/lib/validations";

export interface ActionResult {
  error?: string;
  success?: string;
}

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "");
}

async function admin() {
  const user = await getSession();
  return user?.role === "ADMIN" ? user : null;
}

export async function adminVerificationAction(
  formData: FormData,
): Promise<ActionResult> {
  const user = await admin();
  if (!user) return { error: "Administrator access is required." };
  const parsed = adminVerificationSchema.safeParse({
    userId: field(formData, "userId"),
    action: field(formData, "action"),
    notes: field(formData, "notes"),
  });
  if (!parsed.success) return { error: "Choose approve or reject and add review notes." };
  db.update(workerProfiles)
    .set({
      verificationStatus: parsed.data.action === "APPROVE" ? "VERIFIED" : "REJECTED",
      verificationNotes: parsed.data.notes || null,
      updatedAt: new Date(),
    })
    .where(eq(workerProfiles.userId, parsed.data.userId))
    .run();
  return {
    success: parsed.data.action === "APPROVE"
      ? "Worker verified and can now apply for gigs."
      : "Worker verification rejected.",
  };
}

export async function adminDisputeAction(
  formData: FormData,
): Promise<ActionResult> {
  const user = await admin();
  if (!user) return { error: "Administrator access is required." };
  const parsed = adminDisputeSchema.safeParse({
    gigId: field(formData, "gigId"),
    action: field(formData, "action"),
    notes: field(formData, "notes"),
  });
  if (!parsed.success) return { error: "Choose a dispute resolution." };
  const actor = { id: user.id, role: "ADMIN" as const };
  const result = parsed.data.action === "REFUND_BUYER"
    ? refundGig(parsed.data.gigId, actor)
    : releaseEscrow(parsed.data.gigId, "ADMIN", actor);
  if (!result.ok) {
    return {
      error: result.reason === "gig-not-disputed"
        ? "This dispute has already been resolved."
        : "The dispute could not be resolved. Refresh and try again.",
    };
  }
  return {
    success: parsed.data.action === "REFUND_BUYER"
      ? "Buyer refund recorded and escrow closed."
      : "Escrow released to the worker atomically.",
  };
}

export async function adminPayoutAction(
  formData: FormData,
): Promise<ActionResult> {
  const user = await admin();
  if (!user) return { error: "Administrator access is required." };
  const parsed = adminPayoutSchema.safeParse({
    payoutId: field(formData, "payoutId"),
    action: field(formData, "action"),
    eftReference: field(formData, "eftReference"),
  });
  if (!parsed.success) return { error: "Choose mark paid or reject." };
  const actor = { id: user.id, role: "ADMIN" as const };
  const result = parsed.data.action === "MARK_PAID"
    ? markPayoutPaid(parsed.data.payoutId, parsed.data.eftReference ?? "", actor)
    : rejectPayout(parsed.data.payoutId, actor);
  if (!result.ok) {
    return {
      error: result.reason === "eft-reference-required"
        ? "Enter the EFT reference."
        : "This payout has already been processed.",
    };
  }
  return { success: parsed.data.action === "MARK_PAID" ? "Payout marked as paid." : "Payout rejected and wallet refunded." };
}
