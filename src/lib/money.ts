/**
 * Money helpers.
 *
 * ALL monetary values are stored as integer ZAR cents (R 250.00 === 25000).
 * Parsing and fee calculations use integer arithmetic; no floating-point
 * monetary values are persisted or used for settlement.
 */

const GROUPING = /\B(?=(\d{3})+(?!\d))/g;

function assertCents(cents: number): number {
  if (!Number.isSafeInteger(cents)) {
    throw new Error("Amount must be a safe integer number of cents");
  }
  return cents;
}

/** Format integer cents as South African Rand, e.g. 25000 -> "R 250.00". */
export function formatZAR(cents: number): string {
  const value = assertCents(cents);
  const negative = value < 0;
  const abs = Math.abs(value);
  const rands = Math.floor(abs / 100);
  const remainder = abs % 100;
  const grouped = rands.toString().replace(GROUPING, " ");
  return `${negative ? "-" : ""}R ${grouped}.${remainder.toString().padStart(2, "0")}`;
}

/** Compact Rand formatting for whole-rand amounts, e.g. 25000 -> "R 250". */
export function formatZARCompact(cents: number): string {
  const value = assertCents(cents);
  if (value % 100 === 0) {
    const rands = Math.trunc(value / 100);
    const grouped = Math.abs(rands).toString().replace(GROUPING, " ");
    return `${rands < 0 ? "-" : ""}R ${grouped}`;
  }
  return formatZAR(value);
}

/**
 * Parse a user-entered Rand string ("250", "250.00", "1 234,50") to cents.
 * The decimal part is handled as text so binary floating point never enters
 * the money calculation.
 */
export function parseZARCents(input: string): number | null {
  if (typeof input !== "string") return null;
  const cleaned = input
    .trim()
    .replace(/R/gi, "")
    .replace(/[\s\u00a0]/g, "")
    .replace(/,/g, ".");
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const [, sign, whole, fraction = ""] = match;
  const rands = Number(whole);
  if (!Number.isSafeInteger(rands)) return null;
  const cents = rands * 100 + Number(fraction.padEnd(2, "0") || "0");
  if (!Number.isSafeInteger(cents)) return null;
  return sign === "-" ? -cents : cents;
}

/** Convert an integer number of Rand to cents without using floats. */
export function randToCents(value: number): number | null {
  if (!Number.isSafeInteger(value)) return null;
  const cents = value * 100;
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Format an average rating stored as rating * 100 (e.g. 490 -> "4.9"). */
export function formatRating(avgRatingCents: number | null | undefined): string {
  if (avgRatingCents == null) return "New";
  const value = Math.round(avgRatingCents) / 100;
  return value.toFixed(1);
}

/** Format a timestamp as a short, tabular-friendly date string. */
export function formatDate(input: Date | number | null | undefined): string {
  if (!input) return "—";
  const date = typeof input === "number" ? new Date(input) : input;
  return date.toLocaleDateString("en-ZA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(input: Date | number | null | undefined): string {
  if (!input) return "—";
  const date = typeof input === "number" ? new Date(input) : input;
  return date.toLocaleDateString("en-ZA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
