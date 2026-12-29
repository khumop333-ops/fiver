import { notFound } from "next/navigation";
import { requirePageRole } from "@/lib/auth/session";
import { getGigDetail, getWorkerProfileForViewer, listGigMessages } from "@/lib/queries";
import { formatDateTime, formatZAR } from "@/lib/money";
import { PageHeader } from "@/components/layout/page-header";
import { StatusTimeline } from "@/components/marketplace/status-timeline";
import { MessageThread } from "@/components/marketplace/message-thread";
import { ActionForm } from "@/components/forms/action-form";
import { FileUpload } from "@/components/forms/file-upload";
import { applyToGigAction, raiseDisputeAction, startGigAction, submitPinAction, submitProofAction } from "@/app/actions/gigs";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VerificationBadge } from "@/components/ui/status-badge";

export const dynamic = "force-dynamic";

export default async function WorkerGigDetailPage({ params }: { params: { id: string } }) {
  const user = await requirePageRole("WORKER");
  const gig = getGigDetail(params.id, user);
  if (!gig) notFound();
  const profile = getWorkerProfileForViewer(user.id, user)?.profile;
  const messages = listGigMessages(gig.id, user);
  const isAssigned = gig.workerId === user.id;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={gig.title} description={`${gig.category} · ${gig.suburb} · ${formatDateTime(gig.scheduledAt)} · ${gig.durationHours} hours`} />
      <StatusTimeline status={gig.status} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          <Card><CardContent className="px-5 py-5"><h2 className="text-sm font-semibold">Job details</h2><p className="mt-2 whitespace-pre-wrap text-sm text-muted">{gig.description}</p><div className="mt-4 border-t border-line pt-4 text-sm"><span className="text-muted">Your payout:</span> <span className="font-semibold tnum">{formatZAR(gig.workerPayoutCents)}</span></div></CardContent></Card>
          {gig.address ? <Card><CardContent className="px-5 py-5"><h2 className="text-sm font-semibold">Exact work address</h2><p className="mt-2 text-sm">{gig.address}</p>{gig.buyerName ? <p className="mt-2 text-sm text-muted">Buyer: {gig.buyerName}</p> : null}{gig.buyerPhone ? <p className="mt-1 text-sm text-muted">Phone / WhatsApp: <span className="tnum">{gig.buyerPhone}</span></p> : null}</CardContent></Card> : null}
          {gig.proofPhotoUrl ? <Card><CardContent className="px-5 py-5"><h2 className="text-sm font-semibold">Proof photo</h2><img src={gig.proofPhotoUrl} alt="Completion proof" className="mt-3 max-h-96 w-full rounded-md border border-line object-contain" /></CardContent></Card> : null}

          {gig.status === "OPEN" && !isAssigned ? <Card><CardContent className="px-5 py-5"><h2 className="text-sm font-semibold">Apply for this gig</h2>{profile?.verificationStatus === "VERIFIED" ? <ActionForm action={applyToGigAction} submitLabel="Send application" className="mt-4"><input type="hidden" name="gigId" value={gig.id} /><Label htmlFor="worker-note">One-line note</Label><Textarea id="worker-note" name="note" rows={2} maxLength={200} required /></ActionForm> : <p className="mt-2 text-sm text-muted">Your profile must be ID verified before applying. <a href="/worker/profile" className="font-medium text-ink hover:underline">Update profile</a>.</p>}</CardContent></Card> : null}
          {isAssigned && gig.status === "FUNDED_ESCROW" ? <Card><CardContent className="px-5 py-5"><h2 className="text-sm font-semibold">Ready when you arrive</h2><p className="mt-1 text-sm text-muted">Escrow is funded. Start the gig when you reach the work address.</p><ActionForm action={startGigAction} submitLabel="Start gig" variant="teal" className="mt-4"><input type="hidden" name="gigId" value={gig.id} /></ActionForm></CardContent></Card> : null}
          {isAssigned && gig.status === "IN_PROGRESS" ? <div className="flex flex-col gap-4"><Card><CardContent className="px-5 py-5"><h2 className="text-sm font-semibold">Upload completion proof</h2><p className="mt-1 text-sm text-muted">A timestamped photo helps the buyer approve the job.</p><ActionForm action={submitProofAction} submitLabel="Attach proof" variant="outline" className="mt-4"><input type="hidden" name="gigId" value={gig.id} /><FileUpload name="proofPhotoUrl" label="Proof photo" kind="PROOF_PHOTO" gigId={gig.id} /></ActionForm></CardContent></Card><Card><CardContent className="px-5 py-5"><h2 className="text-sm font-semibold">Enter buyer PIN</h2><p className="mt-1 text-sm text-muted">The buyer shares a 4-digit PIN after confirming the work. This releases escrow to your wallet.</p><ActionForm action={submitPinAction} submitLabel="Submit PIN & release funds" variant="teal" className="mt-4"><input type="hidden" name="gigId" value={gig.id} /><Label htmlFor="completion-pin">4-digit PIN</Label><Input id="completion-pin" name="pin" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required className="text-center text-2xl tracking-[0.3em] tnum" /></ActionForm></CardContent></Card></div> : null}
          {["FUNDED_ESCROW", "IN_PROGRESS", "DISPUTED", "COMPLETED"].includes(gig.status) ? <section className="flex flex-col gap-3"><h2 className="text-lg font-semibold tracking-tight">Private deal room</h2><MessageThread gigId={gig.id} messages={messages} viewerId={user.id} />{gig.status !== "DISPUTED" && gig.status !== "COMPLETED" ? <ActionForm action={raiseDisputeAction} variant="destructive" submitLabel="Raise a dispute"><input type="hidden" name="gigId" value={gig.id} /></ActionForm> : null}</section> : null}
        </div>
        <aside className="flex flex-col gap-4"><Card><CardContent className="px-4 py-4"><h3 className="text-sm font-semibold">Payment protection</h3><p className="mt-2 text-xs leading-relaxed text-muted">Your payout stays in escrow until the buyer confirms completion or an admin resolves a dispute. Available and pending balances are shown on your dashboard.</p></CardContent></Card><Card><CardContent className="px-4 py-4"><h3 className="text-sm font-semibold">Verification</h3><div className="mt-2"><VerificationBadge status={profile?.verificationStatus ?? "PENDING"} /></div></CardContent></Card></aside>
      </div>
    </div>
  );
}
