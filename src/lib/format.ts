const usdWhole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const usdCents = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** $1,234 for large amounts, $12.34 below $100 so small bills aren't rounded to $0. */
export function usd(amount: number): string {
  return Math.abs(amount) >= 100 ? usdWhole.format(amount) : usdCents.format(amount);
}

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
export function count(n: number): string {
  return compact.format(n);
}
