/** Exact integer cents (e.g., $900.00 === 90000) to avoid floating-point drift */
export type Cents = number;

export function dollars(amount: number): Cents {
  return Math.round(amount * 100);
}

export function centsToDollars(cents: Cents): number {
  return cents / 100;
}

export function formatMoney(
  cents: Cents,
  options?: { accountingParens?: boolean; showPlus?: boolean; showCents?: boolean },
): string {
  const accountingParens = options?.accountingParens ?? true;
  const showPlus = options?.showPlus ?? false;
  const hasRemainder = Math.abs(cents % 100) !== 0;
  const showCents = options?.showCents ?? hasRemainder;

  const absDollars = Math.abs(cents) / 100;
  const formatted = absDollars.toLocaleString('en-US', {
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  });

  if (cents === 0) return '$0';
  if (cents < 0) {
    return accountingParens ? `($${formatted})` : `-$${formatted}`;
  }
  return showPlus ? `+$${formatted}` : `$${formatted}`;
}

/** Parse user dollar input like "$900", "900", "(600)", "-300" into exact Cents (or null if invalid) */
export function parseDollarInput(raw: string): Cents | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  const isParenNeg = cleaned.startsWith('(') && cleaned.endsWith(')');
  const stripped = cleaned.replace(/[$,\s()]/g, '');
  if (!stripped || stripped === '-' || stripped === '+') return null;
  const num = Number(stripped);
  if (Number.isNaN(num) || !Number.isFinite(num)) return null;
  const signed = isParenNeg ? -Math.abs(num) : num;
  return dollars(signed);
}
