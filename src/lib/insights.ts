/** The last `count` months, oldest first, as "YYYY-MM". */
export function lastMonths(count: number, now = new Date()) {
  return Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (count - 1 - i), 1))
      .toISOString()
      .slice(0, 7),
  );
}

export function sumByMonth(
  payments: { amount_paid: number; payment_date: string }[],
  months: string[],
) {
  const totals = new Map(months.map((m) => [m, 0]));
  for (const { amount_paid, payment_date } of payments) {
    const key = payment_date.slice(0, 7);
    if (totals.has(key)) totals.set(key, totals.get(key)! + Number(amount_paid));
  }
  return [...totals].map(([month, collected]) => ({ month, collected }));
}

/** Counts by label, largest first. */
export function countBy<T>(items: T[], label: (item: T) => string) {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(label(item), (counts.get(label(item)) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export const PERIODS = { month: "This month", last: "Last month", six: "6 months" };
export type Period = keyof typeof PERIODS;
type Month = { month: string; collected: number };

/** The total for a period, the months it covers, and something to compare it with. Months are oldest first. */
export function moneySummary(revenue: Month[], period: Period) {
  const [before, last, current] = revenue.slice(-3);
  if (period === "month") return { total: current.collected, months: [current.month], compare: last.collected };
  if (period === "last") return { total: last.collected, months: [last.month], compare: before.collected };
  const best = revenue.reduce((top, m) => (m.collected > top.collected ? m : top));
  return {
    total: revenue.reduce((sum, m) => sum + m.collected, 0),
    months: revenue.map((m) => m.month),
    compare: 0,
    best: best.collected > 0 ? best : undefined,
  };
}

/** One plain sentence on what to do about overdue members. */
export function renewalAdvice(running: number, overdue: number): { tone: "good" | "warn" | "bad"; text: string } {
  if (overdue === 0) return { tone: "good", text: "Everyone has a running plan." };
  const action = overdue === 1 ? "Call them, or mark them as left." : "Call them, or mark the ones who quit as left.";
  if (overdue > running) return { tone: "bad", text: `Most of your members haven't renewed. ${action}` };
  return { tone: "warn", text: `${overdue} ${overdue === 1 ? "member hasn't" : "members haven't"} renewed. ${action}` };
}

/** The first name, or every name that shares first place. Expects the largest first. */
export const topNames = (groups: { name: string; count: number }[]) =>
  groups.filter((g) => g.count === groups[0].count).map((g) => g.name);
