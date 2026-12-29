import crypto from "crypto";

const PAYSTACK_API = "https://api.paystack.co";

export function paystackSecretKey(): string {
  return process.env.PAYSTACK_SECRET_KEY ?? "";
}

export function isLivePayments(): boolean {
  return Boolean(paystackSecretKey());
}

export interface PaystackInitializeResult {
  ok: boolean;
  authorizationUrl?: string;
  reference?: string;
  message?: string;
}

/** Create a Paystack checkout session using integer ZAR cents (kobo). */
export async function initializeTransaction(args: {
  reference: string;
  email: string;
  amountCents: number;
  metadata: Record<string, string>;
}): Promise<PaystackInitializeResult> {
  const secret = paystackSecretKey();
  if (!secret) return { ok: false, message: "Paystack is not configured" };
  if (!Number.isSafeInteger(args.amountCents) || args.amountCents <= 0) {
    return { ok: false, message: "Invalid payment amount" };
  }
  try {
    const response = await fetch(`${PAYSTACK_API}/transaction/initialize`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: args.email,
        amount: args.amountCents,
        reference: args.reference,
        metadata: args.metadata,
        callback_url: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/buyer/gigs/${args.metadata.gigId}`,
      }),
      cache: "no-store",
    });
    const data = (await response.json()) as {
      status: boolean;
      data?: { authorization_url: string; reference: string };
      message?: string;
    };
    if (!response.ok || !data.status || !data.data) {
      return { ok: false, message: data.message ?? "Paystack error" };
    }
    return {
      ok: true,
      authorizationUrl: data.data.authorization_url,
      reference: data.data.reference,
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Network error",
    };
  }
}

/** Verify the `x-paystack-signature` header (HMAC-SHA512 of the raw body). */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string | null,
): boolean {
  const secret = paystackSecretKey();
  if (!secret || !signature || !/^[a-f0-9]{128}$/i.test(signature)) {
    return false;
  }
  const expected = crypto
    .createHmac("sha512", secret)
    .update(rawBody, "utf8")
    .digest("hex");
  return crypto.timingSafeEqual(
    Buffer.from(expected, "hex"),
    Buffer.from(signature, "hex"),
  );
}

/** Build a unique, Paystack-safe reference for a gig checkout. */
export function buildReference(): string {
  return `SHIFTS A${Date.now().toString(36).toUpperCase()}${crypto
    .randomBytes(6)
    .toString("hex")
    .toUpperCase()}`.replace(/\s/g, "").slice(0, 40);
}
