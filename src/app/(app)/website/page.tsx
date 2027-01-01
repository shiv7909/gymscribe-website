import type { Metadata } from "next";
import Link from "next/link";
import { WebsiteEditor } from "@/components/website/editor";
import { ShareLink } from "@/components/website/share";
import { Badge, buttonClass, Card, PageHeader, textLinkClass } from "@/components/ui";
import { getGymProfile, getPlans, requireGym } from "@/lib/data/gym";
import { getWebsite, getWebsiteOffer } from "@/lib/data/website";
import { addDays, formatDate, formatMoney, plural, todayInIndia } from "@/lib/format";
import { cleanContent, isColor, isTemplate, slugFrom } from "@/lib/website/content";
import { addressParts, shownUrl, siteUrl, websitePlans } from "@/lib/website/site";

export const metadata: Metadata = { title: "Your website" };

export default async function WebsitePage({ searchParams }: PageProps<"/website">) {
  const [asked, status, gym, saved, plans] = await Promise.all([searchParams, requireGym(), getGymProfile(), getWebsite(), getPlans({ activeOnly: true })]);
  const content = cleanContent(saved?.content);
  const chosen = {
    template: isTemplate(asked.template) && !saved?.paid_at ? asked.template : isTemplate(saved?.template) ? saved.template : "iron",
    color: asked.color !== undefined && isColor(Number(asked.color)) && !saved?.paid_at ? Number(asked.color) : (saved?.color ?? 0),
  } as const;

  const known = { gym_name: gym.gym_name, phone: gym.phone, address: gym.address, city: gym.city, plans: websitePlans(plans) };
  const editor = {
    known,
    ...chosen, saved: content, gymId: gym.id, gym: gym.gym_name.trim(), plans: plans.map((p) => p.plan_name),
    fallback: { address: gym.address ?? "", city: gym.city ?? "", phone: gym.phone },
  };

  if (!saved?.paid_at) {
    const { price, yearly, plan } = await getWebsiteOffer();
    const offer = {
      website: formatMoney(price), total: formatMoney(yearly ? price : price + (plan?.price ?? 0)),
      plan: yearly ? null : { name: plan?.name ?? "12 Months", price: formatMoney(plan?.price ?? 0) },
      left: status.days_left ? plural(status.days_left, "day") : "", address: saved?.slug ?? slugFrom(gym.gym_name), parts: addressParts,
    };
    // Someone who has just picked a look on the public page has read this already.
    const why = asked.template ? undefined : {
      address: shownUrl(offer.address), begun: !!saved,
      price: yearly
        ? `${offer.website} once. No yearly website fee. Pay only after you see your website.`
        : `${offer.website} once, with any paid GymScribe plan. No yearly website fee. Pay only after you see your website.`,
    };
    return (
      <>
        <PageHeader title={`A website for ${gym.gym_name.trim()}`} description={yearly ? "Make it, see it, and pay only if you like it." : "Make it and see it free. Putting it live needs a paid GymScribe plan."} />
        {status.is_expired ? (
          <Card title="Renew your GymScribe plan first">
            <p className="mb-5">A gym website works together with an active GymScribe plan.{saved && " What you made so far is kept."}</p>
            <Link href="/settings/billing" className={buttonClass()}>See GymScribe plans</Link>
          </Card>
        ) : (
          <WebsiteEditor key="draft" {...editor} offer={offer} why={why} />
        )}
      </>
    );
  }

  const slug = saved.slug!; // a paid website always has one
  const url = siteUrl(slug);
  const off = addDays(status.expiry_date, 8);
  const isOff = status.is_expired && off <= todayInIndia();
  return (
    <>
      <PageHeader title="Your website" />
      <Card className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            <Badge tone={isOff ? "bad" : status.is_expired ? "warn" : "good"}>{isOff ? "Switched off" : status.is_expired ? `Goes off on ${formatDate(off)}` : "Live"}</Badge>
            <p className="mt-2 text-lg break-all text-ink">{shownUrl(slug)}</p>
          </div>
          {!isOff && (
            <div className="flex flex-wrap gap-3">
              <a href={url} target="_blank" rel="noopener" className={buttonClass()}>Open website<span className="sr-only"> (in a new tab)</span></a>
              <ShareLink url={url} gym={gym.gym_name.trim()} />
              <Link href="/enquiries" className={buttonClass("secondary")}>Enquiries</Link>
            </div>
          )}
        </div>
        {!status.is_expired && (
          <p className="mt-4 text-sm">Your GymScribe plan ends on {formatDate(status.expiry_date)}. If you don&apos;t renew, your website goes off on {formatDate(off)}.</p>
        )}
        {status.is_expired && (
          <p className="mt-4">
            Your GymScribe plan has ended. <Link href="/settings/billing" className={textLinkClass}>Renew it</Link>{" "}
            {isOff ? "and this same website comes back. You don't pay for the website again." : "to keep your website on."}
          </p>
        )}
      </Card>
      {!status.is_expired && <WebsiteEditor key="live" {...editor} />}
    </>
  );
}
