import { notFound, redirect } from "next/navigation";
import { requirePageRole } from "@/lib/auth/session";
import { getGigDetail, getPaymentIntentForBuyer } from "@/lib/queries";
import { isLivePayments } from "@/lib/paystack";
import { formatZAR } from "@/lib/money";
import { PageHeader } from "@/components/layout/page-header";
import { ActionForm } from "@/components/forms/action-form";
import { mockPayAction, checkoutAction } from "@/app/actions/gigs";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({ params, searchParams }: { params: { id: string }; searchParams?: { ref?: string } }) {
  const user = await requirePageRole("BUYER");
  const gig = getGigDetail(params.id, user);
  if (!gig || gig.buyerId !== user.id) notFound();
  const reference = searchParams?.ref ?? "";
  const intent = reference ? getPaymentIntentForBuyer(gig.id, reference, user) : null;
  if (!intent) redirect(`/buyer/gigs/${gig.id}`);
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <PageHeader title="Escrow checkout" description="Review the itemised charge before payment." />
      <Card><CardContent className="px-5 py-5">
        <h2 className="text-sm font-semibold">{gig.title}</h2>
        <div className="mt-4 flex flex-col gap-2 text-sm">
          <div className="flex justify-between"><span className="text-muted">Worker payout</span><span className="tnum">{formatZAR(gig.workerPayoutCents)}</span></div>
          <div className="flex justify-between"><span className="text-muted">Platform fee</span><span className="tnum">{formatZAR(gig.platformFeeCents)}</span></div>
          <div className="flex justify-between border-t border-line pt-2 font-semibold"><span>Total</span><span className="tnum">{formatZAR(gig.totalChargeCents)}</span></div>
        </div>
        <div className="mt-4 rounded-md border border-line bg-surface px-3 py-2 text-xs text-muted">Reference: <span className="tnum">{intent.reference}</span></div>
        {isLivePayments() ? (
          <ActionForm action={checkoutAction} submitLabel="Continue to Paystack" className="mt-5"><input type="hidden" name="gigId" value={gig.id} /></ActionForm>
        ) : (
          <div className="mt-5">
            <div className="rounded-md border border-amber/20 bg-amber-soft px-3 py-2 text-xs text-amber">Development mock: no Paystack key is configured. This confirms the same escrow path without moving real money.</div>
            <ActionForm action={mockPayAction} submitLabel={`Confirm mock payment of ${formatZAR(gig.totalChargeCents)}`} variant="teal" className="mt-4"><input type="hidden" name="gigId" value={gig.id} /><input type="hidden" name="reference" value={intent.reference} /></ActionForm>
          </div>
        )}
      </CardContent></Card>
    </div>
  );
}
