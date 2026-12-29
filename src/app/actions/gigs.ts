"use server";

import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import {
  applyToGig,
  acceptApplication,
  bookWorker,
  cancelGig,
  createCheckout,
  createGig,
  declineApplication,
  raiseDispute,
  sendGigMessage,
  startGig,
  submitProof,
  submitReview,
} from "@/lib/marketplace";
import { confirmDeposit, releaseEscrow } from "@/lib/escrow";
import { getPaymentIntentForBuyer } from "@/lib/queries";
import {
  applicationSchema,
  gigCreateSchema,
  pinSchema,
  reviewSchema,
} from "@/lib/validations";
import { parseZARCents } from "@/lib/money";
import { isLivePayments } from "@/lib/paystack";

export interface ActionResult {
  error?: string;
  success?: string;
}

const ERROR_MESSAGES: Record<string, string> = {
  "invalid-budget": "Enter a valid budget of at least R 10.00.",
  "invalid-duration": "Duration must be a whole number of hours.",
  "invalid-date": "Enter a valid date and time.",
  "gig-not-found": "This gig no longer exists.",
  "not-owner": "You do not own this gig.",
  "not-buyer": "Only the buyer can review this gig.",
  "gig-not-open": "This gig is no longer open.",
  "gig-not-cancellable": "This gig can no longer be cancelled.",
  "deposit-already-confirmed": "This gig has already been paid.",
  "gig-not-awaiting-payment": "This gig is not awaiting payment.",
  "application-not-found": "Application not found.",
  "application-not-pending": "That application has already been handled.",
  "gig-not-funded": "Escrow has not been funded for this gig yet.",
  "not-assigned": "You are not the assigned worker for this gig.",
  "gig-not-in-progress": "The gig must be in progress first.",
  "gig-not-completed": "The gig is not completed yet.",
  "already-reviewed": "You have already reviewed this gig.",
  "invalid-rating": "Choose a rating from 1 to 5.",
  "gig-not-disputable": "This gig cannot be disputed right now.",
  "not-participant": "You are not part of this gig.",
  "no-worker-assigned": "No worker is assigned to this gig.",
  "gig-not-disputed": "This gig is not disputed.",
  "worker-not-verified": "This worker is not ID verified.",
  "worker-profile-missing": "Complete your worker profile first.",
  "already-applied": "You have already applied to this gig.",
  "cannot-apply-to-own-gig": "You cannot apply to your own gig.",
  "cannot-book-own-gig": "You cannot book yourself.",
  "invalid-pin": "Incorrect PIN. Ask the buyer to confirm the 4-digit code.",
  "not-admin": "Administrator access is required.",
  "insufficient-escrow": "The escrow balance is not available.",
  "gig-state-changed": "The gig changed. Refresh and try again.",
  "deal-room-locked": "The deal room unlocks after escrow is funded.",
  "invalid-message": "Enter a message of up to 2,000 characters.",
  "invalid-proof-upload": "Upload the proof photo through the secure uploader.",
};

function formatError(reason: string | undefined): string {
  return ERROR_MESSAGES[reason ?? ""] ?? "Something went wrong. Please try again.";
}

function stringField(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "");
}

export async function createGigAction(
  formData: FormData,
): Promise<ActionResult> {
  const user = await getSession();
  if (!user || user.role !== "BUYER") {
    return { error: "Sign in as a buyer to post a gig." };
  }
  const scheduledRaw = stringField(formData, "scheduledAt");
  const scheduledAt = new Date(scheduledRaw);
  const budgetCents = parseZARCents(stringField(formData, "budget"));
  const parsed = gigCreateSchema.safeParse({
    title: stringField(formData, "title"),
    category: stringField(formData, "category"),
    description: stringField(formData, "description"),
    suburb: stringField(formData, "suburb"),
    address: stringField(formData, "address"),
    scheduledAt: scheduledRaw,
    durationHours: Number(stringField(formData, "durationHours")),
    budgetCents: budgetCents ?? NaN,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the gig details." };
  }
  if (Number.isNaN(scheduledAt.getTime())) return { error: "Enter a valid date and time." };
  const result = createGig(user.id, {
    ...parsed.data,
    scheduledAt,
  });
  if (!result.ok || !result.id) return { error: formatError(result.reason) };
  redirect(`/buyer/gigs/${result.id}`);
}

export async function cancelGigAction(formData: FormData): Promise<ActionResult> {
  const user = await getSession();
  if (!user || user.role !== "BUYER") return { error: "Not authorised." };
  const result = cancelGig(stringField(formData, "gigId"), user.id);
  if (!result.ok) return { error: formatError(result.reason) };
  return { success: "Gig cancelled." };
}

export async function acceptApplicationAction(
  formData: FormData,
): Promise<ActionResult> {
  const user = await getSession();
  if (!user || user.role !== "BUYER") return { error: "Not authorised." };
  const result = acceptApplication(
    stringField(formData, "gigId"),
    stringField(formData, "applicationId"),
    user.id,
  );
  if (!result.ok) return { error: formatError(result.reason) };
  return { success: "Worker assigned. Proceed to escrow payment." };
}

export async function declineApplicationAction(
  formData: FormData,
): Promise<ActionResult> {
  const user = await getSession();
  if (!user || user.role !== "BUYER") return { error: "Not authorised." };
  const result = declineApplication(stringField(formData, "applicationId"), user.id);
  if (!result.ok) return { error: formatError(result.reason) };
  return { success: "Application declined." };
}

export async function bookWorkerAction(formData: FormData): Promise<ActionResult> {
  const user = await getSession();
  if (!user || user.role !== "BUYER") return { error: "Not authorised." };
  const result = bookWorker(
    stringField(formData, "gigId"),
    user.id,
    stringField(formData, "workerId"),
  );
  if (!result.ok) return { error: formatError(result.reason) };
  return { success: "Worker booked. Proceed to escrow payment." };
}

export async function checkoutAction(formData: FormData): Promise<void> {
  const user = await getSession();
  if (!user || user.role !== "BUYER") redirect("/login");
  const gigId = stringField(formData, "gigId");
  const result = await createCheckout(gigId, user.id);
  if (!result.ok) {
    redirect(`/buyer/gigs/${gigId}?error=${encodeURIComponent(formatError(result.reason))}`);
  }
  if (result.mode === "live" && result.authorizationUrl) redirect(result.authorizationUrl);
  redirect(`/buyer/checkout/${gigId}?ref=${encodeURIComponent(result.reference ?? "")}`);
}

/** Safe development-only confirmation. Never available when a live key exists. */
export async function mockPayAction(formData: FormData): Promise<void> {
  const user = await getSession();
  if (!user || user.role !== "BUYER") redirect("/login");
  if (isLivePayments()) redirect("/buyer");
  const gigId = stringField(formData, "gigId");
  const reference = stringField(formData, "reference");
  const intent = getPaymentIntentForBuyer(gigId, reference, user);
  if (!intent || intent.status !== "PENDING") redirect(`/buyer/gigs/${gigId}?error=Invalid%20checkout`);
  const result = confirmDeposit(reference, {
    gigId,
    amountCents: intent.amountCents,
  });
  if (!result.ok) redirect(`/buyer/gigs/${gigId}?error=${encodeURIComponent(formatError(result.reason))}`);
  redirect(`/buyer/gigs/${gigId}?paid=1`);
}

export async function startGigAction(formData: FormData): Promise<ActionResult> {
  const user = await getSession();
  if (!user || user.role !== "WORKER") return { error: "Not authorised." };
  const result = startGig(stringField(formData, "gigId"), user.id);
  if (!result.ok) return { error: formatError(result.reason) };
  return { success: "Gig started. The clock is running." };
}

export async function submitProofAction(formData: FormData): Promise<ActionResult> {
  const user = await getSession();
  if (!user || user.role !== "WORKER") return { error: "Not authorised." };
  const gigId = stringField(formData, "gigId");
  const url = stringField(formData, "proofPhotoUrl").trim();
  if (!url) return { error: "Upload a proof photo first." };
  const result = submitProof(gigId, user.id, url);
  if (!result.ok) return { error: formatError(result.reason) };
  return { success: "Proof photo attached." };
}

export async function submitPinAction(formData: FormData): Promise<ActionResult> {
  const user = await getSession();
  if (!user || user.role !== "WORKER") return { error: "Not authorised." };
  const parsed = pinSchema.safeParse({
    gigId: stringField(formData, "gigId"),
    pin: stringField(formData, "pin"),
  });
  if (!parsed.success) return { error: "Enter the 4-digit PIN." };
  const result = releaseEscrow(parsed.data.gigId, "PIN", {
    id: user.id,
    role: user.role,
    pin: parsed.data.pin,
  });
  if (!result.ok) return { error: formatError(result.reason) };
  return { success: "PIN accepted. Funds released to your wallet." };
}

export async function approveAndReleaseAction(
  formData: FormData,
): Promise<ActionResult> {
  const user = await getSession();
  if (!user || user.role !== "BUYER") return { error: "Not authorised." };
  const result = releaseEscrow(stringField(formData, "gigId"), "BUYER_APPROVE", {
    id: user.id,
    role: user.role,
  });
  if (!result.ok) return { error: formatError(result.reason) };
  return { success: "Funds released to the worker." };
}

export async function raiseDisputeAction(formData: FormData): Promise<ActionResult> {
  const user = await getSession();
  if (!user) return { error: "Not authorised." };
  const result = raiseDispute(stringField(formData, "gigId"), user.id);
  if (!result.ok) return { error: formatError(result.reason) };
  return { success: "Dispute opened. An admin will review the proof and messages." };
}

export async function applyToGigAction(formData: FormData): Promise<ActionResult> {
  const user = await getSession();
  if (!user || user.role !== "WORKER") return { error: "Not authorised." };
  const parsed = applicationSchema.safeParse({
    gigId: stringField(formData, "gigId"),
    note: stringField(formData, "note"),
  });
  if (!parsed.success) return { error: "Check your application note." };
  const result = applyToGig(parsed.data.gigId, user.id, parsed.data.note ?? "");
  if (!result.ok) return { error: formatError(result.reason) };
  return { success: "Application sent to the buyer." };
}

export async function submitReviewAction(formData: FormData): Promise<ActionResult> {
  const user = await getSession();
  if (!user || user.role !== "BUYER") return { error: "Not authorised." };
  const parsed = reviewSchema.safeParse({
    gigId: stringField(formData, "gigId"),
    rating: Number(stringField(formData, "rating")),
    comment: stringField(formData, "comment"),
  });
  if (!parsed.success) return { error: "Choose a rating from 1 to 5." };
  const result = submitReview(
    parsed.data.gigId,
    user.id,
    parsed.data.rating,
    parsed.data.comment ?? "",
  );
  if (!result.ok) return { error: formatError(result.reason) };
  return { success: "Review published." };
}

export async function sendMessageAction(formData: FormData): Promise<ActionResult> {
  const user = await getSession();
  if (!user) return { error: "Not authorised." };
  const result = sendGigMessage(
    stringField(formData, "gigId"),
    user.id,
    stringField(formData, "message"),
  );
  if (!result.ok) return { error: formatError(result.reason) };
  return { success: "Message sent." };
}
