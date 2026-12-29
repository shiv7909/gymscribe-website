import type { Metadata } from "next";
import { BarList, RevenueChart } from "@/components/charts";
import { FilterTabs } from "@/components/filter-tabs";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { getInsights } from "@/lib/data/insights";
import { formatMoney, formatMonth, plural } from "@/lib/format";
import { moneySummary, PERIODS, renewalAdvice, topNames, type Period } from "@/lib/insights";

export const metadata: Metadata = { title: "Reports" };

const TOP_PLANS = 5;
const GENDERS: Record<string, string> = { Male: "Men", Female: "Women" };

export default async function ReportsPage({ searchParams }: PageProps<"/insights">) {
  const wanted = String((await searchParams).period ?? "");
  const period: Period = Object.hasOwn(PERIODS, wanted) ? (wanted as Period) : "month";
  const { summary, revenue, plans, genders } = await getInsights();
  const money = moneySummary(revenue, period);
  const members = summary.total_members;
  const advice = renewalAdvice(summary.running_plan_members, summary.expired_members);
  const other = plans.slice(TOP_PLANS).reduce((sum, p) => sum + p.count, 0);
  const shownPlans = other ? [...plans.slice(0, TOP_PLANS), { name: "Other plans", count: other }] : plans;
  const popular = topNames(plans);

  return (
    <>
      <PageHeader title="Reports" description="How your gym is doing, in simple numbers." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="How much money came in?" className="lg:col-span-2">
          <FilterTabs
            label="Choose a period" wrap
            tabs={(Object.keys(PERIODS) as Period[]).map((key) => ({
              label: PERIODS[key], href: key === "month" ? "/insights" : `/insights?period=${key}`, current: key === period,
            }))}
          />
          <Figure>{formatMoney(money.total)}</Figure>
          <p>
            {period === "month" && <>This month so far. All of last month: <strong className="text-ink">{formatMoney(money.compare)}</strong>.</>}
            {period === "last" && <>All of last month. The month before: <strong className="text-ink">{formatMoney(money.compare)}</strong>.</>}
            {period === "six" && (money.best
              ? <>In the last 6 months. Best month: <strong className="text-ink">{formatMonth(money.best.month)}, {formatMoney(money.best.collected)}</strong>.</>
              : "No payments in the last 6 months.")}
          </p>
          <div className="mt-4 pb-9"><RevenueChart data={revenue} highlight={money.months} /></div>
        </Card>

        <Card title="Who still has to pay?">
          <Figure tone={summary.total_pending > 0 ? "text-warn" : "text-good"}>{formatMoney(summary.total_pending)}</Figure>
          <p>{summary.pending_members > 0 ? `To collect from ${plural(summary.pending_members, "member")}.` : members > 0 ? "Every member has paid in full." : "No members yet."}</p>
          {summary.inactive_pending_members > 0 && (
            <p className="num mt-1">
              Also <strong className="text-ink">{formatMoney(summary.inactive_pending)}</strong> from{" "}
              {plural(summary.inactive_pending_members, "person", "people")} who left.
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            {summary.pending_members > 0 && <ButtonLink href="/renewals?view=pending" small>See who</ButtonLink>}
            {summary.inactive_pending_members > 0 && (
              <ButtonLink href="/renewals?view=inactive-pending" variant="secondary" small>See people who left</ButtonLink>
            )}
          </div>
        </Card>

        <Card title="Are members renewing?">
          {members === 0 ? <p className="text-muted">No members yet.</p> : (
            <>
              <dl className="mt-3 grid grid-cols-2 gap-4">
                <div>
                  <dd className="num text-3xl font-light text-good">{summary.running_plan_members.toLocaleString("en-IN")}</dd>
                  <dt className="mt-1 text-sm font-normal">with a running plan</dt>
                </div>
                <div>
                  <dd className={`num text-3xl font-light ${summary.expired_members ? "text-bad-active" : "text-muted"}`}>{summary.expired_members.toLocaleString("en-IN")}</dd>
                  <dt className="mt-1 text-sm font-normal">overdue, plan has ended</dt>
                </div>
              </dl>
              <div aria-hidden="true" className="mt-4 flex h-3 gap-0.5">
                <div className="bg-good" style={{ flexGrow: summary.running_plan_members }} />
                <div className="bg-bad" style={{ flexGrow: summary.expired_members }} />
              </div>
              <p className={`mt-4 rounded-control px-4 py-3 text-ink ${{ good: "bg-good-tint", warn: "bg-warn-tint", bad: "bg-bad-tint" }[advice.tone]}`}>{advice.text}</p>
              {summary.expired_members > 0 && (
                <div className="mt-5"><ButtonLink href="/renewals?view=overdue" small>See overdue members</ButtonLink></div>
              )}
            </>
          )}
        </Card>

        <Card title="Which plan is most popular?" className="lg:col-span-2">
          {popular.length > 0 && (
            <p className="mb-5 text-lg">
              <strong className="text-ink">{popular.join(" and ")}</strong>
              {popular.length === 1 ? `, chosen by ${plans[0].count} of ${plural(members, "member")}.` : `, with ${plural(plans[0].count, "member")} each.`}
            </p>
          )}
          <BarList data={shownPlans} total={members} />
          {members > 0 && (
            <p className="num mt-6 border-t border-line pt-4 text-sm text-muted">
              {genders.map(({ name, count }) => `${GENDERS[name] ?? name}: ${count}`).join(", ")}. People who left are not counted.
            </p>
          )}
        </Card>
      </div>
    </>
  );
}

const Figure = ({ tone = "text-ink", children }: { tone?: string; children: string }) => (
  <p className={`num mt-3 mb-1 text-4xl font-light tracking-tight break-words sm:text-5xl ${tone}`}>{children}</p>
);
