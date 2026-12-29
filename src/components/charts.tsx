import { formatMoney, formatMonth } from "@/lib/format";

/**
 * Collected per month. One measure, so one color and no legend. The value is
 * printed on each bar and the list is real text, so no separate table is needed.
 */
export function RevenueChart({ data, highlight }: { data: { month: string; collected: number }[]; /** Months to draw in blue. All of them if left out. */ highlight?: string[] }) {
  const max = Math.max(...data.map((d) => d.collected), 1);
  return (
    <ol className="flex h-64 items-end gap-2 border-b border-line-strong sm:gap-6">
      {data.map(({ month, collected }) => (
        <li key={month} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
          <span className="num mb-2 text-center text-xs font-bold text-ink sm:text-sm">
            <span className="sr-only">{formatMonth(month)}: </span>
            <span aria-hidden="true" className="sm:hidden">{short(collected)}</span>
            <span className="max-sm:sr-only">{formatMoney(collected)}</span>
          </span>
          <span
            aria-hidden="true"
            className={`mx-auto block w-full max-w-14 rounded-t-[0.625rem] ${!highlight || highlight.includes(month) ? "bg-primary" : "bg-line-strong"}`}
            style={{ height: `${(collected / max) * 75}%`, minHeight: collected ? 2 : 0 }}
          />
          <span aria-hidden="true" className="absolute inset-x-0 top-full pt-2 text-center text-sm text-muted">{formatMonth(month)}</span>
        </li>
      ))}
    </ol>
  );
}

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
const short = (value: number) => `₹${compact.format(value)}`;

/** How many members fall in each group, as labelled bars. A full bar is everyone, so its length matches the percentage. */
export function BarList({ data, total }: { data: { name: string; count: number }[]; total: number }) {
  if (data.length === 0) return <p className="text-muted">No members yet.</p>;
  return (
    <ul className="space-y-4">
      {data.map(({ name, count }) => (
        <li key={name} className="group">
          <div className="mb-1.5 flex justify-between gap-4 text-sm">
            <span className="min-w-0 break-words">{name}</span>
            <span className="num shrink-0">
              <strong className="text-ink">{count.toLocaleString("en-IN")}</strong>{" "}
              <span className="text-muted">({Math.round((count / total) * 100)}%)</span>
            </span>
          </div>
          <div aria-hidden="true" className="h-3 overflow-hidden rounded-full bg-surface">
            <div className="h-full rounded-full bg-primary transition-colors group-hover:bg-primary-active" style={{ width: `${(count / total) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
