import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { gigs, paymentIntents } from "@/lib/db/schema";
import { confirmDeposit } from "@/lib/escrow";
import { verifyWebhookSignature } from "@/lib/paystack";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PaystackWebhook {
  event?: string;
  data?: {
    reference?: string;
    amount?: number;
    currency?: string;
    status?: string;
    metadata?: { gigId?: string; buyerId?: string } | string;
  };
}

/**
 * Paystack webhook. The raw body is verified before JSON parsing or any database
 * write. Only a successful ZAR charge for our own pending intent can fund escrow.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");
  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let webhook: PaystackWebhook;
  try {
    webhook = JSON.parse(rawBody) as PaystackWebhook;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Paystack sends other event types; acknowledge those without changing state.
  if (webhook.event !== "charge.success") {
    return NextResponse.json({ received: true });
  }
  const data = webhook.data;
  if (
    !data?.reference ||
    data.status !== "success" ||
    data.currency !== "ZAR" ||
    !Number.isSafeInteger(data.amount) ||
    (data.amount ?? 0) <= 0
  ) {
    return NextResponse.json({ error: "Invalid charge" }, { status: 400 });
  }

  const intent = db
    .select()
    .from(paymentIntents)
    .where(eq(paymentIntents.reference, data.reference))
    .get();
  if (!intent) return NextResponse.json({ error: "Unknown reference" }, { status: 404 });
  const gig = db.select().from(gigs).where(eq(gigs.id, intent.gigId)).get();
  if (!gig || gig.buyerId !== intent.buyerId) {
    return NextResponse.json({ error: "Reference mismatch" }, { status: 400 });
  }

  let metadata: { gigId?: string; buyerId?: string } = {};
  if (typeof data.metadata === "string") {
    try {
      metadata = JSON.parse(data.metadata) as { gigId?: string; buyerId?: string };
    } catch {
      return NextResponse.json({ error: "Invalid metadata" }, { status: 400 });
    }
  } else if (data.metadata) {
    metadata = data.metadata;
  }
  if (metadata.gigId && metadata.gigId !== gig.id) {
    return NextResponse.json({ error: "Metadata mismatch" }, { status: 400 });
  }
  if (metadata.buyerId && metadata.buyerId !== gig.buyerId) {
    return NextResponse.json({ error: "Metadata mismatch" }, { status: 400 });
  }
  if (intent.amountCents !== data.amount || gig.totalChargeCents !== data.amount) {
    return NextResponse.json({ error: "Amount mismatch" }, { status: 400 });
  }

  const result = confirmDeposit(data.reference, {
    gigId: gig.id,
    amountCents: data.amount,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.reason ?? "Confirmation failed" }, { status: 400 });
  }
  // confirmDeposit returns ok for an already-confirmed intent, making retries
  // idempotent without acknowledging failed or cancelled checkouts.
  return NextResponse.json({ received: true });
}
