import type { Metadata } from "next";
import { requirePageRole } from "@/lib/auth/session";
import { listVerificationQueue } from "@/lib/queries";
import { formatDate } from "@/lib/money";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { ActionForm } from "@/components/forms/action-form";
import { adminVerificationAction } from "@/app/actions/admin";
import { Card, CardContent } from "@/components/ui/card";
import { VerificationBadge } from "@/components/ui/status-badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const metadata: Metadata = { title: "Verification queue" };
export const dynamic = "force-dynamic";

export default async function VerificationsPage() {
  const user = await requirePageRole("ADMIN");
  const queue = listVerificationQueue(user);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="ID verification queue" description="Inspect private ID documents and profile photos. Approval enables applications; rejection keeps the worker out of the marketplace." />
      {queue.length === 0 ? <EmptyState title="No worker profiles" description="New worker onboarding profiles will appear here." /> : <div className="flex flex-col gap-4">{queue.map((worker) => <Card key={worker.userId}><CardContent className="flex flex-col gap-4 px-5 py-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-sm font-semibold">{worker.fullName}</h2><p className="mt-1 text-xs text-muted">{worker.email} · {worker.phone || "No phone"} · {worker.suburb || "No suburb"}, {worker.city || "No city"}</p><p className="mt-1 text-xs text-muted">Submitted {formatDate(worker.createdAt)} · ID last four: <span className="tnum">{worker.idNumberLast4 ?? "----"}</span></p></div><VerificationBadge status={worker.verificationStatus} /></div>
        <div className="grid gap-3 sm:grid-cols-2">{worker.idDocUrl ? <a href={worker.idDocUrl} target="_blank" rel="noreferrer" className="rounded-md border border-line px-3 py-2 text-sm font-medium text-ink hover:bg-surface">View private ID document</a> : <span className="rounded-md border border-dashed border-line px-3 py-2 text-sm text-muted">No ID document uploaded</span>}{worker.profilePhotoUrl ? <a href={worker.profilePhotoUrl} target="_blank" rel="noreferrer" className="rounded-md border border-line px-3 py-2 text-sm font-medium text-ink hover:bg-surface">View profile photo</a> : <span className="rounded-md border border-dashed border-line px-3 py-2 text-sm text-muted">No profile photo</span>}</div>
        {worker.verificationNotes ? <p className="rounded-md bg-surface px-3 py-2 text-sm text-muted">Review notes: {worker.verificationNotes}</p> : null}
        <div className="grid gap-4 border-t border-line pt-4 md:grid-cols-2">
          <ActionForm action={adminVerificationAction} submitLabel="Approve worker" variant="teal"><input type="hidden" name="userId" value={worker.userId} /><input type="hidden" name="action" value="APPROVE" /><Label htmlFor={`notes-approve-${worker.userId}`}>Review notes</Label><Input id={`notes-approve-${worker.userId}`} name="notes" defaultValue={worker.verificationNotes ?? ""} maxLength={500} /></ActionForm>
          <ActionForm action={adminVerificationAction} submitLabel="Reject worker" variant="destructive"><input type="hidden" name="userId" value={worker.userId} /><input type="hidden" name="action" value="REJECT" /><Label htmlFor={`notes-reject-${worker.userId}`}>Review notes</Label><Input id={`notes-reject-${worker.userId}`} name="notes" defaultValue={worker.verificationNotes ?? ""} maxLength={500} /></ActionForm>
        </div>
      </CardContent></Card>)}</div>}
    </div>
  );
}
