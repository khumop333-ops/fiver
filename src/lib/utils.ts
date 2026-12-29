import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Generate a URL-safe unique id. */
export function uid(prefix = ""): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "")
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return prefix ? `${prefix}_${random}` : random;
}

/** Generate a 4-digit completion PIN. */
export function generatePin(): string {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return String(1000 + (values[0] % 9000)).padStart(4, "0");
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

/** True when the app is running with a live Paystack key. */
export function isLivePayments(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY);
}
