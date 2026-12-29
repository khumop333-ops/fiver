import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageRole } from "@/lib/auth/session";
import {
  getGigDetail,
  getReviewForGig,
  listApplicationsForGig,
  listGigMessages,
  listPublicWorkers,
} from "@/lib/queries";
import { formatDateTime, formatRating, formatZAR } from "@/lib/money";
import { PageHeader } from "@/components/layout/page-header";
import { StatusTimeline } from "@/components/marketplace/status-timeline";
import { MessageThread } from "@/components/marketplace/message-thread";
import { WorkerCard } from "@/components/marketplace/worker-card";
import { ActionForm } from "@/components/forms/action-form";
import {
  acceptApplicationAction,
  approveAndReleaseAction,
  bookWorkerAction,
  cancelGigAction,
  checkoutAction,
  declineApplicationAction,
  raiseDisputeAction,
  submitReviewAction,
} from "@/app/actions/gigs";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { VerificationBadge } from "@/components/ui/status-badge";

export const dynamic = "force-dynamic";

export default async function BuyerGigDetailPage({ params }: { params: { id: string } }) {
  const user = await requirePageRole("BUYER");
  const gig = getGigDetail(params.id, user);
  if (!gig || (gig.buyerId !== user.id && user.role !== "ADMIN")) notFound();
  const applications = listApplicationsForGig(gig.id, user);
  const messages = listGigMessages(gig.id, user);
  const review = getReviewForGig(gig.id, user);
  const workers = gig.status === "OPEN" ? listPublicWorkers() : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={gig.title}
        description={`${gig.category} · ${gig.suburb} · ${formatDateTime(gig.scheduledAt)} · ${gig.durationHours} hours`}
        actions={gig.status === "OPEN" || gig.status === "PENDING_PAYMENT" ? (
          <ActionForm action={cancelGigAction}>
            <input type="hidden" name="gigId" value={gig.id} />
          </ActionForm>
        ) : undefined}
      />
      <StatusTimeline status={gig.status} />
      {gig.address ? <div className="rounded-md border border-line bg-surface px-4 py-3 text-sm"><span className="font-medium">Work address:</span> {gig.address}</div> : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-6">
          <Card><CardContent className="px-5 py-5">
            <h2 className="text-sm font-semibold">Job details</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{gig.description}</p>
            <div className="mt-5 border-t border-line pt-4">
              <div className="flex justify-between text-sm"><span className="text-muted">Worker payout</span><span className="tnum">{formatZAR(gig.workerPayoutCents)}</span></div>
              <div className="mt-2 flex justify-between text-sm"><span className="text-muted">Platform fee</span><span className="tnum">{formatZAR(gig.platformFeeCents)}</span></div>
              <div className="mt-2 flex justify-between border-t border-line pt-2 text-sm font-semibold"><span>Total charge</span><span className="tnum">{formatZAR(gig.totalChargeCents)}</span></div>
            </div>
          </CardContent></Card>

          {gig.status === "OPEN" ? (
            <section className="flex flex-col gap-4">
              <h2 className="text-lg font-semibold tracking-tight">Applications</h2>
              {applications.length === 0 ? <p className="text-sm text-muted">No applications yet. You can also book a verified worker directly below.</p> : applications.map((application) => (
                <Card key={application.id}><CardContent className="flex flex-col gap-4 px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div><div className="text-sm font-semibold">{application.workerName}</div><div className="mt-1 text-xs text-muted">{[application.suburb, application.city].filter(Boolean).join(", ")} · {application.completedGigsCount} completed · {formatRating(application.avgRatingCents)} rating</div></div>
                    <VerificationBadge status={application.verificationStatus} />
                  </div>
                  {application.note ? <p className="rounded-md bg-surface px-3 py-2 text-sm text-muted">“{application.note}”</p> : null}
                  {application.status === "PENDING" ? <div className="flex flex-wrap gap-2">
                    <ActionForm action={acceptApplicationAction} submitLabel="Accept & assign" submitClassName="h-8 px-3 text-xs">
                      <input type="hidden" name="gigId" value={gig.id} /><input type="hidden" name="applicationId" value={application.id} />
                    </ActionForm>
                    <ActionForm action={declineApplicationAction} variant="outline" submitLabel="Decline" submitClassName="h-8 px-3 text-xs">
                      <input type="hidden" name="applicationId" value={application.id} />
                    </ActionForm>
                  </div> : <span className="text-xs font-medium uppercase tracking-wide text-muted">{application.status.toLowerCase()}</span>}
                </CardContent></Card>
              ))}
            </section>
          ) : null}

          {gig.status === "OPEN" && workers.length > 0 ? (
            <section className="flex flex-col gap-4"><h2 className="text-lg font-semibold tracking-tight">Book a worker directly</h2><div className="grid gap-3 md:grid-cols-2">{workers.map((worker) => <WorkerCard key={worker.userId} worker={worker} action={<ActionForm action={bookWorkerAction} submitLabel="Book & pay" submitClassName="h-8 px-3 text-xs"><input type="hidden" name="gigId" value={gig.id} /><input type="hidden" name="workerId" value={worker.userId} /></ActionForm>} />)}</div></section>
          ) : null}

          {gig.status === "PENDING_PAYMENT" ? (
            <Card><CardContent className="px-5 py-5"><h2 className="text-sm font-semibold">Fund escrow</h2><p className="mt-1 text-sm text-muted">Pay {formatZAR(gig.totalChargeCents)} by Paystack. Funds are released only after completion is confirmed.</p><ActionForm action={checkoutAction} submitLabel={`Pay ${formatZAR(gig.totalChargeCents)} into escrow`} className="mt-4"><input type="hidden" name="gigId" value={gig.id} /></ActionForm></CardContent></Card>
          ) : null}

          {gig.completionPin ? (
            <Card><CardContent className="px-5 py-5"><h2 className="text-sm font-semibold">Completion PIN</h2><p className="mt-1 text-sm text-muted">Share this 4-digit PIN with the worker after the job. The worker enters it to release funds.</p><div className="mt-3 inline-block rounded-md border border-line bg-surface px-4 py-2 text-2xl font-semibold tracking-[0.3em] tnum">{gig.completionPin}</div></CardContent></Card>
          ) : null}

          {gig.proofPhotoUrl ? <Card><CardContent className="px-5 py-5"><h2 className="text-sm font-semibold">Completion proof</h2><img src={gig.proofPhotoUrl} alt="Worker completion proof" className="mt-3 max-h-96 w-full rounded-md border border-line object-contain" /></CardContent></Card> : null}

          {gig.status === "IN_PROGRESS" ? <Card><CardContent className="px-5 py-5"><h2 className="text-sm font-semibold">Confirm completion</h2><p className="mt-1 text-sm text-muted">Review the photo proof and PIN, then release the worker payout.</p><ActionForm action={approveAndReleaseAction} submitLabel="Approve & release funds" variant="teal" className="mt-4"><input type="hidden" name="gigId" value={gig.id} /></ActionForm></CardContent></Card> : null}

          {gig.status === "COMPLETED" && !review ? <Card><CardContent className="px-5 py-5"><h2 className="text-sm font-semibold">Rate your worker</h2><ActionForm action={submitReviewAction} submitLabel="Publish review" className="mt-4"><input type="hidden" name="gigId" value={gig.id} /><div className="flex flex-col gap-1.5"><Label htmlFor="rating">Rating (1–5)</Label><Input id="rating" name="rating" type="number" min={1} max={5} step={1} required /></div><div className="flex flex-col gap-1.5"><Label htmlFor="comment">One-sentence review</Label><Textarea id="comment" name="comment" rows={2} maxLength={500} /></div></ActionForm></CardContent></Card> : null}
          {review ? <Card><CardContent className="px-5 py-5"><h2 className="text-sm font-semibold">Your review</h2><p className="mt-2 text-sm"><span className="tnum">{review.rating} / 5</span> · {review.comment || "No written comment"}</p></CardContent></Card> : null}

          {["FUNDED_ESCROW", "IN_PROGRESS", "DISPUTED", "COMPLETED"].includes(gig.status) ? <section className="flex flex-col gap-3"><h2 className="text-lg font-semibold tracking-tight">Private deal room</h2><MessageThread gigId={gig.id} messages={messages} viewerId={user.id} />{gig.status !== "DISPUTED" && gig.status !== "COMPLETED" ? <ActionForm action={raiseDisputeAction} variant="destructive" submitLabel="Raise a dispute"><input type="hidden" name="gigId" value={gig.id} /></ActionForm> : null}</section> : null}
        </div>

        <aside className="flex flex-col gap-4">
          <Card><CardContent className="px-4 py-4"><h3 className="text-sm font-semibold">Assigned worker</h3>{gig.workerName ? <><div className="mt-2 text-sm">{gig.workerName}</div><div className="mt-1 text-xs text-muted">{gig.workerCompletedGigsCount} completed · {formatRating(gig.workerAvgRatingCents)} rating</div><div className="mt-2"><VerificationBadge status={gig.workerVerificationStatus ?? "PENDING"} /></div></> : <p className="mt-2 text-sm text-muted">No worker assigned yet.</p>}</CardContent></Card>
          <Card><CardContent className="px-4 py-4"><h3 className="text-sm font-semibold">Escrow protection</h3><p className="mt-2 text-xs leading-relaxed text-muted">Payment is held in the internal ledger. The worker wallet is credited only after PIN confirmation, buyer approval, or admin dispute resolution.</p></CardContent></Card>
          {gig.buyerPhone ? <Card><CardContent className="px-4 py-4"><h3 className="text-sm font-semibold">Buyer contact</h3><p className="mt-2 text-sm tnum">{gig.buyerPhone}</p></CardContent></Card> : null}
        </aside>
      </div>
    </div>
  );
}
