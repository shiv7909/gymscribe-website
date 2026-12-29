import type { Metadata } from "next";
import Link from "next/link";
import { PayButton } from "@/components/pay-button";
import { Badge, buttonClass, Card, DataList, PageHeader, textLinkClass } from "@/components/ui";
import { getAppPlans, requireGym } from "@/lib/data/gym";
import { getWebsiteState } from "@/lib/data/website";
import { formatDate, formatMoney, plural } from "@/lib/format";
import { site } from "@/lib/site";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "GymScribe plan" };

export default async function BillingPage() {
  const [gym, plans, website] = await Promise.all([requireGym(), getAppPlans(), getWebsiteState()]);
  const contact = whatsappLink(site.supportWhatsApp, `Hi, I'd like to renew GymScribe for ${gym.gym_name}.`);

  return (
    <>
      <PageHeader title="GymScribe plan" back={{ href: "/settings", label: "Settings" }} />
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.6fr]">
        <Card title="Your plan">
          <DataList
            rows={[
              ["Plan", gym.plan_name ?? gym.tier],
              ["Status", <Badge key="status" tone={gym.is_expired ? "bad" : "good"}>{gym.is_expired ? "Ended" : "Active"}</Badge>],
              ["Started", formatDate(gym.start_date)],
              [gym.is_expired ? "Ended" : "Ends", formatDate(gym.expiry_date)],
              ...(gym.is_expired ? [] : [["Time left", plural(gym.days_left, "day")] as [string, string]]),
            ]}
          />
        </Card>
        <Card title="Plans and prices">
          <ul className="divide-y divide-line border-y border-line">
            {plans.map((plan) => (
              <li key={plan.plan_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4">
                <span className="num">
                  <span className="block font-bold text-ink">{plan.plan_name}</span>
                  <span className="text-sm text-muted">{formatMoney(plan.price_per_month)} a month</span>
                  {plan.duration_days >= 365 && website && !website.site?.live && (
                    <span className="mt-1 block max-w-64 text-sm text-muted">
                      You can also get your <Link href="/website" className={textLinkClass}>own gym website</Link> for {formatMoney(website.offer.price)} once
                    </span>
                  )}
                </span>
                <PayButton
                  item={{ plan_id: plan.plan_id }} name={plan.plan_name} price={formatMoney(plan.price)} description={`GymScribe for ${plan.plan_name.toLowerCase()}`}
                  done={`Paid. ${plan.plan_name} added to your plan.`} later="Your plan updates by itself once it does."
                />
              </li>
            ))}
          </ul>
          <p className="my-5">
            {gym.is_expired
              ? "Your new plan starts the day you pay."
              : "Your new days are added after the days you have left, so you lose nothing by paying early."}{" "}
            Razorpay handles the payment. It doesn&apos;t renew by itself.
          </p>
          <a href={contact!} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
            Ask us on WhatsApp<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </Card>
      </div>
    </>
  );
}
