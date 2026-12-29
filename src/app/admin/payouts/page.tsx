import type { Metadata } from "next";
import { requirePageRole } from "@/lib/auth/session";
import { listPayouts } from "@/lib/queries";
import { formatDateTime, formatZAR } from "@/lib/money";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { ActionForm } from "@/components/forms/action-form";
import { adminPayoutAction } from "@/app/actions/admin";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const metadata: Metadata = { title: "Payout queue" };
export const dynamic = "force-dynamic";

export default async function PayoutsPage() {
  const user = await requirePageRole("ADMIN");
  const payouts = listPayouts(user);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="EFT payout queue" description="Review worker bank details, copy them into your banking app, then mark the payout paid with an EFT reference." />
      {payouts.length === 0 ? <EmptyState title="No payout requests" description="Worker withdrawal requests will appear here." /> : <div className="flex flex-col gap-4">{payouts.map((payout) => <Card key={payout.id}><CardContent className="flex flex-col gap-4 px-5 py-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-sm font-semibold">{payout.fullName}</h2><p className="mt-1 text-xs text-muted">{payout.email} · Requested {formatDateTime(payout.createdAt)}</p></div><div className="text-right"><div className="text-lg font-semibold tnum">{formatZAR(payout.amountCents)}</div><div className="text-xs uppercase tracking-wide text-muted">{payout.status.toLowerCase()}</div></div></div>
        <div className="rounded-md border border-line bg-surface px-3 py-2 text-sm"><div className="font-medium">{payout.bankName || "Bank not supplied"}</div><div className="mt-1 text-muted">Account: <span className="tnum">{payout.bankAccountNumber || "—"}</span> · Branch: <span className="tnum">{payout.bankBranchCode || "—"}</span></div>{payout.eftReference ? <div className="mt-1 text-xs">EFT reference: <span className="tnum">{payout.eftReference}</span></div> : null}</div>
        {payout.status === "PENDING" ? <div className="grid gap-4 border-t border-line pt-4 md:grid-cols-2"><ActionForm action={adminPayoutAction} submitLabel="Mark paid" variant="teal"><input type="hidden" name="payoutId" value={payout.id} /><input type="hidden" name="action" value="MARK_PAID" /><Label htmlFor={`eft-${payout.id}`}>EFT reference</Label><Input id={`eft-${payout.id}`} name="eftReference" required minLength={3} maxLength={80} /></ActionForm><ActionForm action={adminPayoutAction} submitLabel="Reject & refund wallet" variant="destructive"><input type="hidden" name="payoutId" value={payout.id} /><input type="hidden" name="action" value="REJECT" /></ActionForm></div> : null}
      </CardContent></Card>)}</div>}
    </div>
  );
}
