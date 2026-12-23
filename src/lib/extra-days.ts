const DAY = 86_400_000;

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/** A fair price for extra days, from what the last plan cost. A month counts as 30 days: ₹2,000 a month is ₹1,333 for 20 days. */
export function suggestedAmount(plan: { price: number; start: string; end: string }, days: number) {
  const months = Math.max(1, Math.round(daysBetween(plan.start, plan.end) / 30.44));
  return Math.max(0, Math.round((plan.price / (months * 30)) * days));
}
