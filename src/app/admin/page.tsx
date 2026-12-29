import Link from "next/link";
import { requirePageRole } from "@/lib/auth/session";
import { getAdminStats, listLedger, listVerificationQueue } from "@/lib/queries";
import { formatDateTime, formatZAR } from "@/lib/money";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { VerificationBadge } from "@/components/ui/status-badge";

export const dynamic = "force-dynamic";

const typeLabels: Record<string, string> = {
  PAYSTACK_DEPOSIT: "Paystack deposit",
  ESCROW_RELEASE: "Escrow release",
  PLATFORM_FEE: "Platform fee",
  PAYOUT_REQUEST: "Payout request",
  PAYOUT_COMPLETED: "Payout completed",
  REFUND: "Buyer refund",
};

export default async function AdminOverviewPage() {
  const user = await requirePageRole("ADMIN");
  const stats = getAdminStats(user);
  const queue = listVerificationQueue(user, "PENDING");
  const ledger = listLedger(user, 8);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Operator console" description="Verification, disputes, payouts, and the append-only financial ledger." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total escrow held" value={formatZAR(stats.totalEscrowHeldCents)} tone="teal" />
        <StatCard label="Platform fees earned" value={formatZAR(stats.platformFeesEarnedCents)} />
        <StatCard label="Completed gigs" value={String(stats.completedGigs)} />
        <StatCard label="Open gigs" value={String(stats.openGigs)} />
        <StatCard label="Pending verifications" value={String(stats.pendingVerifications)} tone="amber" />
        <StatCard label="Disputed gigs" value={String(stats.disputedGigs)} tone="crimson" />
        <StatCard label="Pending payouts" value={String(stats.pendingPayouts)} tone="amber" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between"><h2 className="text-lg font-semibold tracking-tight">Verification queue</h2><Link href="/admin/verifications" className="text-sm font-medium text-ink hover:underline">Open queue</Link></div>
          {queue.length === 0 ? <p className="text-sm text-muted">No workers waiting for review.</p> : <div className="flex flex-col gap-2">{queue.slice(0, 4).map((worker) => <Card key={worker.userId}><CardContent className="flex items-center justify-between gap-3 px-4 py-3"><div><div className="text-sm font-medium">{worker.fullName}</div><div className="text-xs text-muted">{worker.email} · ID •••• {worker.idNumberLast4 ?? "----"}</div></div><VerificationBadge status={worker.verificationStatus} /></CardContent></Card>)}</div>}
          <Link href="/admin/verifications"><Button variant="outline">Review verifications</Button></Link>
        </section>
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between"><h2 className="text-lg font-semibold tracking-tight">Recent ledger entries</h2><Link href="/admin/ledger" className="text-sm font-medium text-ink hover:underline">Full ledger</Link></div>
          <div className="overflow-hidden rounded-lg border border-line">{ledger.length === 0 ? <p className="px-4 py-4 text-sm text-muted">No ledger entries yet.</p> : ledger.map((entry) => <div key={entry.id} className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 last:border-0"><div><div className="text-sm font-medium">{typeLabels[entry.type] ?? entry.type}</div><div className="text-xs text-muted">{formatDateTime(entry.createdAt)}{entry.paystackReference ? ` · ${entry.paystackReference}` : ""}</div></div><span className="text-sm font-semibold tnum">{formatZAR(entry.amountCents)}</span></div>)}</div>
        </section>
      </div>
      <div className="grid gap-3 sm:grid-cols-3"><Link href="/admin/disputes"><Button variant="outline" className="w-full">Dispute queue ({stats.disputedGigs})</Button></Link><Link href="/admin/payouts"><Button variant="outline" className="w-full">Payout queue ({stats.pendingPayouts})</Button></Link><Link href="/admin/ledger"><Button variant="outline" className="w-full">Ledger overview</Button></Link></div>
    </div>
  );
}
