/**
 * Money helpers (PAY 02).
 *
 * Every amount is a whole number of kobo held in a JS number that must be a safe integer.
 * NGN 3,000 is stored as 300000. No function here uses floating-point division on money:
 * parsing works on the digits as text, and percentages use BigInt.
 */

export const CURRENCY = "NGN" as const;
export type Currency = typeof CURRENCY;

/** A whole number of kobo. The brand is documentation only; validate with `assertKobo`. */
export type Kobo = number;

export const KOBO_PER_NAIRA = 100;

export function isKobo(value: unknown): value is Kobo {
  return typeof value === "number" && Number.isSafeInteger(value);
}

export function assertKobo(value: unknown, label = "amount"): asserts value is Kobo {
  if (!isKobo(value)) {
    throw new TypeError(`${label} must be a whole number of kobo, got ${String(value)}`);
  }
}

// "3000", "3,000", "3000.5", "3,000.50", optional ₦ / NGN prefix and leading minus.
const NAIRA_TEXT = /^(-)?\s*(?:₦|NGN)?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/i;

/** Parse a naira amount typed by a person into kobo, without floating-point maths. */
export function nairaToKobo(input: string): Kobo {
  const match = NAIRA_TEXT.exec(input.trim());
  if (!match) throw new RangeError(`Not a valid naira amount: "${input}"`);
  const [, minus, whole = "0", fraction = ""] = match;
  const digits = whole.replaceAll(",", "") + fraction.padEnd(2, "0");
  const kobo = Number(digits);
  assertKobo(kobo, "naira amount");
  return minus && kobo !== 0 ? -kobo : kobo;
}

export interface FormatOptions {
  /** "always" → ₦3,000.00; "whenNeeded" → ₦3,000 but ₦3,000.50. Default "always". */
  decimals?: "always" | "whenNeeded";
  /** Include the ₦ sign. Default true. */
  symbol?: boolean;
}

/** Format kobo for display, e.g. 300000 → "₦3,000.00". */
export function formatKobo(kobo: Kobo, options: FormatOptions = {}): string {
  assertKobo(kobo);
  const { decimals = "always", symbol = true } = options;
  const negative = kobo < 0;
  const abs = Math.abs(kobo);
  const remainder = abs % KOBO_PER_NAIRA;
  const naira = (abs - remainder) / KOBO_PER_NAIRA; // exact: abs - remainder is a multiple of 100
  const grouped = String(naira).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const showFraction = decimals === "always" || remainder !== 0;
  const body = showFraction ? `${grouped}.${String(remainder).padStart(2, "0")}` : grouped;
  return `${negative ? "-" : ""}${symbol ? "₦" : ""}${body}`;
}

/** Add kobo amounts, failing loudly on non-integers or overflow past the safe range. */
export function sumKobo(...amounts: Kobo[]): Kobo {
  let total = 0;
  for (const amount of amounts) {
    assertKobo(amount);
    total += amount;
  }
  assertKobo(total, "sum");
  return total;
}

/**
 * Apply a rate in basis points (1 bp = 0.01%, 10000 = 100%) to an amount.
 * Rounds half away from zero to the nearest kobo.
 */
export function applyBasisPoints(amount: Kobo, basisPoints: number): Kobo {
  assertKobo(amount);
  if (!Number.isInteger(basisPoints) || basisPoints < 0 || basisPoints > 10_000) {
    throw new RangeError(`basisPoints must be an integer from 0 to 10000, got ${basisPoints}`);
  }
  const product = BigInt(amount) * BigInt(basisPoints);
  const quotient = product / 10_000n; // truncates toward zero
  const twiceRemainder = (product % 10_000n) * 2n;
  let rounded = quotient;
  if (twiceRemainder >= 10_000n) rounded += 1n;
  else if (twiceRemainder <= -10_000n) rounded -= 1n;
  return Number(rounded);
}

/**
 * Split a fare into platform commission and driver share. The two parts always add up
 * to the fare exactly, so ledger journals balance.
 */
export function splitFare(fare: Kobo, commissionBasisPoints: number): { platform: Kobo; driver: Kobo } {
  const platform = applyBasisPoints(fare, commissionBasisPoints);
  return { platform, driver: fare - platform };
}
