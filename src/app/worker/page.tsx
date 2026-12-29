import Link from "next/link";
import { requirePageRole } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { payouts } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getWorkerProfileForViewer, listApplicationsByWorker, listGigsForWorker } from "@/lib/queries";
import { formatZAR, formatRating } from "@/lib/money";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { EmptyState } from "@/components/layout/empty-state";
import { VerificationBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { GigCard } from "@/components/marketplace/gig-card";
import { ActionForm } from "@/components/forms/action-form";
import { requestPayoutAction } from "@/app/actions/worker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const dynamic = "force-dynamic";

export default async function WorkerDashboard() {
  const user = await requirePageRole("WORKER");
  const profile = getWorkerProfileForViewer(user.id, user)?.profile;
  const gigs = listGigsForWorker(user.id, user);
  const applications = listApplicationsByWorker(user.id, user);
  const pendingPayouts = db.select().from(payouts).where(eq(payouts.workerId, user.id)).all();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={`Hello, ${user.name.split(" ")[0]}`}
        description="Track your assignments, wallet balance, and verification status."
        actions={<Link href="/worker/gigs"><Button variant="outline">Browse open gigs</Button></Link>}
      />
      <div className="flex items-center gap-3">
        <VerificationBadge status={profile?.verificationStatus ?? "PENDING"} />
        {profile?.verificationNotes ? <p className="text-sm text-muted">{profile.verificationNotes}</p> : null}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Available wallet" value={formatZAR(profile?.walletBalanceCents ?? 0)} tone="teal" />
        <StatCard label="Pending escrow" value={formatZAR(profile?.pendingEscrowCents ?? 0)} tone="amber" />
        <StatCard label="Completed" value={String(profile?.completedGigsCount ?? 0)} />
        <StatCard label="Rating" value={formatRating(profile?.avgRatingCents)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold tracking-tight">Your assignments</h2>
          {gigs.length === 0 ? <EmptyState title="No assignments yet" description="Apply to an open gig while your ID is being reviewed." action={<Link href="/worker/gigs"><Button variant="outline">Browse gigs</Button></Link>} /> : (
            <div className="grid gap-3">{gigs.map((gig) => <GigCard key={gig.id} gig={gig} href={`/worker/gigs/${gig.id}`} />)}</div>
          )}
          <div>
            <h2 className="mb-3 text-lg font-semibold tracking-tight">Applications</h2>
            {applications.length === 0 ? <p className="text-sm text-muted">No applications yet.</p> : (
              <div className="overflow-hidden rounded-lg border border-line">
                {applications.map((application) => (
                  <div key={application.id} className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 last:border-0">
                    <div><Link href={`/worker/gigs/${application.gigId}`} className="text-sm font-medium text-ink hover:underline">{application.gigTitle}</Link><div className="mt-0.5 text-xs text-muted">{application.suburb} · {formatZAR(application.workerPayoutCents)}</div></div>
                    <span className="text-xs font-medium uppercase tracking-wide text-muted">{application.status.toLowerCase()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          <Card>
            <CardContent className="px-4 py-4">
              <h3 className="text-sm font-semibold">Request an EFT payout</h3>
              <p className="mt-1 text-xs text-muted">Available balance: {formatZAR(profile?.walletBalanceCents ?? 0)}. Admin reviews each request.</p>
              <ActionForm action={requestPayoutAction} submitLabel="Request payout" className="mt-4">
                <Label htmlFor="payout-amount">Amount (ZAR)</Label>
                <Input id="payout-amount" name="amount" inputMode="decimal" required placeholder="250.00" />
              </ActionForm>
            </CardContent>
          </Card>
          {pendingPayouts.length > 0 ? (
            <Card><CardContent className="px-4 py-4"><h3 className="text-sm font-semibold">Payout requests</h3><div className="mt-2 flex flex-col gap-2">{pendingPayouts.map((payout) => <div key={payout.id} className="flex justify-between text-xs"><span className="tnum">{formatZAR(payout.amountCents)}</span><span className="text-muted">{payout.status.toLowerCase()}</span></div>)}</div></CardContent></Card>
          ) : null}
          <Link href="/worker/profile" className="text-sm font-medium text-ink hover:underline">Update profile and bank details →</Link>
        </aside>
      </div>
    </div>
  );
}
