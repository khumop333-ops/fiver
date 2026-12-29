import Link from "next/link";
import { Plus } from "lucide-react";
import { requirePageRole } from "@/lib/auth/session";
import { listGigsForBuyer, listPublicWorkers } from "@/lib/queries";
import { formatZAR } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { EmptyState } from "@/components/layout/empty-state";
import { GigCard } from "@/components/marketplace/gig-card";
import { WorkerCard } from "@/components/marketplace/worker-card";

export const dynamic = "force-dynamic";

export default async function BuyerDashboard() {
  const user = await requirePageRole("BUYER");
  const gigs = listGigsForBuyer(user.id, user);
  const workers = listPublicWorkers().slice(0, 4);
  const active = gigs.filter((gig) => ["PENDING_PAYMENT", "FUNDED_ESCROW", "IN_PROGRESS", "DISPUTED"].includes(gig.status));
  const escrow = active.reduce((sum, gig) => sum + gig.totalChargeCents, 0);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Buyer dashboard"
        description="Post local work, choose a verified worker, and keep payment in escrow until the job is confirmed."
        actions={<Link href="/buyer/gigs/new"><Button><Plus className="h-4 w-4" strokeWidth={1.5} />Post a gig</Button></Link>}
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="Active gigs" value={String(active.length)} />
        <StatCard label="Escrow committed" value={formatZAR(escrow)} tone="teal" />
        <StatCard label="Verified workers" value={String(workers.length)} />
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Your gigs</h2>
          <Link href="/buyer/gigs/new" className="text-sm font-medium text-ink hover:underline">New gig</Link>
        </div>
        {gigs.length === 0 ? (
          <EmptyState title="No gigs yet" description="Post your first local job and choose a verified worker." action={<Link href="/buyer/gigs/new"><Button>Post a gig</Button></Link>} />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {gigs.map((gig) => <GigCard key={gig.id} gig={gig} href={`/buyer/gigs/${gig.id}`} />)}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Verified workers</h2>
          <Link href="/buyer/workers" className="text-sm font-medium text-ink hover:underline">View all</Link>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {workers.map((worker) => <WorkerCard key={worker.userId} worker={worker} />)}
        </div>
      </section>
    </div>
  );
}
