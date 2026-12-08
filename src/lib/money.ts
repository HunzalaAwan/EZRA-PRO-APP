import type { Cents } from '@/data/types';

const whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 });

/** "$3,920" for headline figures; "$340.50" keeps its cents. */
export function money(cents: Cents): string {
  return cents % 100 === 0 ? whole.format(cents / 100) : exact.format(cents / 100);
}

/** Always two decimals, for receipts and balances. */
export function moneyExact(cents: Cents): string {
  return exact.format(cents / 100);
}

/** Dollars from the API → minor units. Rounded, never truncated. */
export function toCents(dollars: number | null | undefined): Cents {
  if (dollars === null || dollars === undefined || Number.isNaN(Number(dollars))) return 0;
  return Math.round(Number(dollars) * 100);
}

export function percentChange(current: number, previous: number | null): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
}
