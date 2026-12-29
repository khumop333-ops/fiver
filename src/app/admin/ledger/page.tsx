import type { Metadata } from "next";
import { requirePageRole } from "@/lib/auth/session";
import { getAdminStats, listAllGigs, listLedger } from "@/lib/queries";
import { formatDateTime, formatZAR } from "@/lib/money";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Ledger overview" };
export const dynamic = "force-dynamic";

const typeLabels: Record<string, string> = { PAYSTACK_DEPOSIT: "Deposit", ESCROW_RELEASE: "Release", PLATFORM_FEE: "Platform fee", PAYOUT_REQUEST: "Payout request", PAYOUT_COMPLETED: "Payout completed", REFUND: "Refund" };

export default async function LedgerPage() {
  const user = await requirePageRole("ADMIN");
  const stats = getAdminStats(user);
  const ledger = listLedger(user, 250);
  const gigs = listAllGigs(user);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Ledger & gig overview" description="Append-only financial events and current gig states. Amounts are integer ZAR cents displayed as Rand." />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><StatCard label="Escrow held" value={formatZAR(stats.totalEscrowHeldCents)} tone="teal" /><StatCard label="Fees earned" value={formatZAR(stats.platformFeesEarnedCents)} /><StatCard label="Completed gigs" value={String(stats.completedGigs)} /><StatCard label="Ledger rows" value={String(ledger.length)} /></div>
      <Card><CardContent className="px-0 py-0"><div className="border-b border-line px-5 py-4"><h2 className="text-sm font-semibold">Append-only escrow ledger</h2></div><Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Gig / user</TableHead><TableHead>Reference</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader><TableBody>{ledger.map((entry) => <TableRow key={entry.id}><TableCell className="tnum">{formatDateTime(entry.createdAt)}</TableCell><TableCell>{typeLabels[entry.type] ?? entry.type}</TableCell><TableCell className="max-w-40 truncate text-xs">{entry.gigId || entry.userId || "Platform"}</TableCell><TableCell className="max-w-40 truncate text-xs tnum">{entry.paystackReference || "—"}</TableCell><TableCell>{entry.status.toLowerCase()}</TableCell><TableCell className="text-right tnum">{formatZAR(entry.amountCents)}</TableCell></TableRow>)}</TableBody></Table>{ledger.length === 0 ? <p className="px-5 py-4 text-sm text-muted">No ledger entries.</p> : null}</CardContent></Card>
      <Card><CardContent className="px-0 py-0"><div className="border-b border-line px-5 py-4"><h2 className="text-sm font-semibold">All gigs</h2></div><Table><TableHeader><TableRow><TableHead>Gig</TableHead><TableHead>Area</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Total charge</TableHead></TableRow></TableHeader><TableBody>{gigs.map((gig) => <TableRow key={gig.id}><TableCell><div className="font-medium">{gig.title}</div><div className="text-xs text-muted">{gig.category}</div></TableCell><TableCell>{gig.suburb}</TableCell><TableCell>{gig.status.replaceAll("_", " ").toLowerCase()}</TableCell><TableCell className="text-right tnum">{formatZAR(gig.totalChargeCents)}</TableCell></TableRow>)}</TableBody></Table>{gigs.length === 0 ? <p className="px-5 py-4 text-sm text-muted">No gigs.</p> : null}</CardContent></Card>
    </div>
  );
}
