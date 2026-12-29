import type { Metadata } from "next";
import { requirePageRole } from "@/lib/auth/session";
import { getWorkerProfileForViewer } from "@/lib/queries";
import { CATEGORIES } from "@/lib/config";
import { saveWorkerProfileAction } from "@/app/actions/worker";
import { PageHeader } from "@/components/layout/page-header";
import { ActionForm } from "@/components/forms/action-form";
import { FileUpload } from "@/components/forms/file-upload";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { VerificationBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = { title: "Worker profile" };
export const dynamic = "force-dynamic";

function categories(value: string | null): string[] {
  if (!value) return [];
  try { return JSON.parse(value) as string[]; } catch { return []; }
}

export default async function WorkerProfilePage() {
  const user = await requirePageRole("WORKER");
  const result = getWorkerProfileForViewer(user.id, user);
  const profile = result?.profile;
  const selected = categories(profile?.categories ?? null);
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader title="Profile & verification" description="Your ID document and bank details are private. Only your first name and surname initial appear publicly." />
      <div className="flex items-center gap-3"><VerificationBadge status={profile?.verificationStatus ?? "PENDING"} />{profile?.verificationNotes ? <p className="text-sm text-muted">{profile.verificationNotes}</p> : null}</div>
      <Card><CardContent className="px-5 py-5">
        <ActionForm action={saveWorkerProfileAction} submitLabel="Save profile" resetOnSuccess className="gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5"><Label htmlFor="fullName">Full name</Label><Input id="fullName" name="fullName" defaultValue={user.name} required /></div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="phone">Mobile / WhatsApp</Label><Input id="phone" name="phone" type="tel" defaultValue={result?.phone ?? ""} required placeholder="0821234567" /></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5"><Label htmlFor="suburb">Suburb</Label><Input id="suburb" name="suburb" defaultValue={profile?.suburb ?? ""} required /></div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="city">City</Label><Input id="city" name="city" defaultValue={profile?.city ?? ""} required placeholder="Pretoria" /></div>
          </div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="bio">Bio</Label><Textarea id="bio" name="bio" defaultValue={profile?.bio ?? ""} rows={3} maxLength={600} placeholder="Tell buyers about your experience and availability." /></div>
          <fieldset className="flex flex-col gap-2"><legend className="text-sm font-medium">Skills / categories</legend><div className="grid gap-2 sm:grid-cols-2">{CATEGORIES.map((category) => <label key={category} className="flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm"><Checkbox name="categories" value={category} defaultChecked={selected.includes(category)} />{category}</label>)}</div></fieldset>
          <div className="flex flex-col gap-1.5"><Label htmlFor="idNumber">SA ID number</Label><Input id="idNumber" name="idNumber" inputMode="numeric" pattern="[0-9]{13}" maxLength={13} placeholder={profile?.idNumberLast4 ? `•••• ${profile.idNumberLast4}` : "13 digits"} /><p className="text-xs text-muted">Only the last four digits are stored. Leave blank when editing to keep them.</p></div>
          <FileUpload name="idDocUrl" label="ID document (private)" kind="ID_DOC" accept="image/jpeg,image/png,image/webp,application/pdf" existingUrl={profile?.idDocUrl} hint="JPG, PNG, WebP, or PDF up to 5 MB. Visible only to you and admin." />
          <FileUpload name="profilePhotoUrl" label="Profile photo" kind="PROFILE_PHOTO" existingUrl={profile?.profilePhotoUrl} hint="A clear photo helps buyers recognise you." />
          <div className="border-t border-line pt-4">
            <h2 className="text-sm font-semibold">Bank details for EFT payouts</h2>
            <p className="mt-1 text-xs text-muted">Visible only to you and the payout administrator.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5"><Label htmlFor="bankName">Bank name</Label><Input id="bankName" name="bankName" defaultValue={profile?.bankName ?? ""} required /></div>
              <div className="flex flex-col gap-1.5"><Label htmlFor="bankAccountNumber">Account number</Label><Input id="bankAccountNumber" name="bankAccountNumber" inputMode="numeric" defaultValue={profile?.bankAccountNumber ?? ""} required /></div>
              <div className="flex flex-col gap-1.5"><Label htmlFor="bankBranchCode">Branch code</Label><Input id="bankBranchCode" name="bankBranchCode" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} defaultValue={profile?.bankBranchCode ?? ""} required /></div>
            </div>
          </div>
        </ActionForm>
      </CardContent></Card>
    </div>
  );
}
