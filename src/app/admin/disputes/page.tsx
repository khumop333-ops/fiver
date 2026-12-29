import type { Metadata } from "next";
import { requirePageRole } from "@/lib/auth/session";
import { listDisputedGigs, listGigMessages } from "@/lib/queries";
import { formatDateTime, formatZAR } from "@/lib/money";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { ActionForm } from "@/components/forms/action-form";
import { adminDisputeAction } from "@/app/actions/admin";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const metadata: Metadata = { title: "Dispute queue" };
export const dynamic = "force-dynamic";

export default async function DisputesPage() {
  const user = await requirePageRole("ADMIN");
  const disputes = listDisputedGigs(user);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dispute queue" description="Review proof and private messages, then atomically refund the buyer or release escrow to the worker." />
      {disputes.length === 0 ? <EmptyState title="No open disputes" description="Disputed gigs will appear here for review." /> : <div className="flex flex-col gap-4">{disputes.map((gig) => {
        const messages = listGigMessages(gig.id, user);
        return <Card key={gig.id}><CardContent className="flex flex-col gap-4 px-5 py-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-sm font-semibold">{gig.title}</h2><p className="mt-1 text-xs text-muted">{gig.suburb} · {formatDateTime(gig.createdAt)} · Buyer: {gig.buyerName} · Worker: {gig.workerName || "Unassigned"}</p></div><span className="text-sm font-semibold tnum">{formatZAR(gig.totalChargeCents)}</span></div>
          <p className="text-sm text-muted">{gig.description}</p>
          <div className="grid gap-3 sm:grid-cols-2">{gig.proofPhotoUrl ? <a href={gig.proofPhotoUrl} target="_blank" rel="noreferrer" className="rounded-md border border-line px-3 py-2 text-sm font-medium hover:bg-surface">View completion proof</a> : <span className="rounded-md border border-dashed border-line px-3 py-2 text-sm text-muted">No proof photo uploaded</span>}<div className="rounded-md border border-line px-3 py-2 text-xs text-muted">Address: {gig.address || "Not supplied"}<br />Buyer phone: {gig.buyerPhone || "Not supplied"}<br />Worker phone: {gig.workerPhone || "Not supplied"}</div></div>
          <div className="rounded-md border border-line bg-surface/50 p-3"><h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Private messages</h3>{messages.length === 0 ? <p className="mt-2 text-sm text-muted">No messages.</p> : <div className="mt-2 flex flex-col gap-2">{messages.map((message) => <div key={message.id} className="text-sm"><span className="font-medium">{message.senderName}:</span> <span className="text-muted">{message.body}</span></div>)}</div>}</div>
          <div className="grid gap-4 border-t border-line pt-4 md:grid-cols-2">
            <ActionForm action={adminDisputeAction} submitLabel="Refund buyer" variant="destructive"><input type="hidden" name="gigId" value={gig.id} /><input type="hidden" name="action" value="REFUND_BUYER" /><Label htmlFor={`refund-notes-${gig.id}`}>Resolution notes</Label><Input id={`refund-notes-${gig.id}`} name="notes" maxLength={500} /></ActionForm>
            <ActionForm action={adminDisputeAction} submitLabel="Release to worker" variant="teal"><input type="hidden" name="gigId" value={gig.id} /><input type="hidden" name="action" value="RELEASE_TO_WORKER" /><Label htmlFor={`release-notes-${gig.id}`}>Resolution notes</Label><Input id={`release-notes-${gig.id}`} name="notes" maxLength={500} /></ActionForm>
          </div>
        </CardContent></Card>;
      })}</div>}
    </div>
  );
}
