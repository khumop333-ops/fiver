"use server";

import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { users, workerProfiles } from "@/lib/db/schema";
import { requestPayout } from "@/lib/escrow";
import { workerProfileSchema } from "@/lib/validations";
import { parseZARCents } from "@/lib/money";
import { isUploadOwned } from "@/lib/uploads";

export interface ActionResult {
  error?: string;
  success?: string;
}

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "");
}

export async function saveWorkerProfileAction(
  formData: FormData,
): Promise<ActionResult> {
  const user = await getSession();
  if (!user || user.role !== "WORKER") {
    return { error: "Sign in as a worker to continue." };
  }

  const categories = formData
    .getAll("categories")
    .map((item) => String(item).trim())
    .filter(Boolean);
  const existing = db
    .select()
    .from(workerProfiles)
    .where(eq(workerProfiles.userId, user.id))
    .get();
  const rawIdNumber = field(formData, "idNumber").trim();
  const parsed = workerProfileSchema.safeParse({
    fullName: field(formData, "fullName"),
    phone: field(formData, "phone").replace(/[\s-]/g, ""),
    suburb: field(formData, "suburb"),
    city: field(formData, "city"),
    bio: field(formData, "bio"),
    categories,
    // On edit, a blank ID means keep the previously stored last four digits.
    idNumber: existing?.idNumberLast4 && !rawIdNumber
      ? "000000000" + existing.idNumberLast4
      : rawIdNumber,
    bankName: field(formData, "bankName"),
    bankAccountNumber: field(formData, "bankAccountNumber"),
    bankBranchCode: field(formData, "bankBranchCode"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please check your details." };
  }

  // Validate every private URL before making any database changes. A tampered
  // form cannot attach another worker's ID document or profile photo.
  const requestedIdDocUrl = field(formData, "idDocUrl").trim();
  const requestedProfilePhotoUrl = field(formData, "profilePhotoUrl").trim();
  if (requestedIdDocUrl && !isUploadOwned(requestedIdDocUrl, user.id, "ID_DOC")) {
    return { error: "The ID document upload is invalid." };
  }
  if (requestedProfilePhotoUrl && !isUploadOwned(requestedProfilePhotoUrl, user.id, "PROFILE_PHOTO")) {
    return { error: "The profile photo upload is invalid." };
  }
  const idDocUrl = requestedIdDocUrl || existing?.idDocUrl || null;
  const profilePhotoUrl = requestedProfilePhotoUrl || existing?.profilePhotoUrl || null;

  const sensitiveDetailsChanged = Boolean(
    !existing ||
      rawIdNumber ||
      (requestedIdDocUrl && requestedIdDocUrl !== existing.idDocUrl) ||
      parsed.data.bankName !== (existing?.bankName ?? "") ||
      parsed.data.bankAccountNumber !== (existing?.bankAccountNumber ?? "") ||
      parsed.data.bankBranchCode !== (existing?.bankBranchCode ?? ""),
  );
  const verificationStatus =
    !existing || existing.verificationStatus === "REJECTED" || sensitiveDetailsChanged
      ? ("PENDING" as const)
      : existing.verificationStatus;
  const values = {
    suburb: parsed.data.suburb,
    city: parsed.data.city,
    bio: parsed.data.bio || null,
    categories: JSON.stringify(parsed.data.categories),
    idNumberLast4: parsed.data.idNumber.slice(-4),
    idDocUrl,
    profilePhotoUrl,
    bankName: parsed.data.bankName,
    bankAccountNumber: parsed.data.bankAccountNumber,
    bankBranchCode: parsed.data.bankBranchCode,
    // Ordinary bio/photo edits do not unnecessarily revoke an approved worker.
    // ID and bank changes always return the profile to the KYC queue.
    verificationStatus,
    verificationNotes: existing?.verificationStatus === "REJECTED"
      ? "Please update your details and resubmit for review."
      : existing?.verificationNotes,
    updatedAt: new Date(),
  };

  db.transaction((tx) => {
    tx.update(users)
      .set({ fullName: parsed.data.fullName, phone: parsed.data.phone || null })
      .where(eq(users.id, user.id))
      .run();
    if (existing) {
      tx.update(workerProfiles)
        .set(values)
        .where(eq(workerProfiles.userId, user.id))
        .run();
    } else {
      tx.insert(workerProfiles)
        .values({ userId: user.id, ...values })
        .run();
    }
  });

  return {
    success: verificationStatus === "VERIFIED"
      ? "Profile saved."
      : "Profile saved. An admin will review your ID before you can apply for gigs.",
  };
}

export async function requestPayoutAction(
  formData: FormData,
): Promise<ActionResult> {
  const user = await getSession();
  if (!user || user.role !== "WORKER") return { error: "Not authorised." };
  const amountCents = parseZARCents(field(formData, "amount"));
  if (amountCents === null || amountCents <= 0) {
    return { error: "Enter a valid amount in Rand." };
  }
  const result = requestPayout(user.id, amountCents);
  if (!result.ok) {
    const messages: Record<string, string> = {
      "invalid-amount": "Enter a valid amount in Rand.",
      "worker-not-found": "Complete your worker profile first.",
      "insufficient-balance": "Amount exceeds your available balance.",
    };
    return { error: messages[result.reason ?? ""] ?? "Could not create payout." };
  }
  return { success: "Payout request submitted for admin approval." };
}
