import type { Metadata } from "next";
import { requirePageRole } from "@/lib/auth/session";
import { listPublicWorkers } from "@/lib/queries";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { WorkerCard } from "@/components/marketplace/worker-card";

export const metadata: Metadata = { title: "Verified workers" };
export const dynamic = "force-dynamic";

export default async function BuyerWorkersPage() {
  await requirePageRole("BUYER");
  const workers = listPublicWorkers();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Verified workers" description="Profiles show a first name and surname initial. Full contact and banking details are never public." />
      {workers.length === 0 ? <EmptyState title="No verified workers yet" description="New workers appear here after admin ID verification." /> : (
        <div className="grid gap-3 md:grid-cols-2">{workers.map((worker) => <WorkerCard key={worker.userId} worker={worker} />)}</div>
      )}
    </div>
  );
}
