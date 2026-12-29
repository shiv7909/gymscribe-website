import Image from "next/image";
import { ShareLink } from "@/components/website/share";
import { buttonClass, ButtonLink } from "@/components/ui";
import type { WebsiteState } from "@/lib/data/website";
import { formatMoney } from "@/lib/format";
import { shownUrl, siteUrl } from "@/lib/website/site";

/** On the Home page: where the gym stands with its own website, and the one next thing to do. */
export function WebsiteCard({ state, gym }: { state: WebsiteState; gym: string }) {
  const { offer, site } = state;
  const price = formatMoney(offer.price);
  const [title, text, button] = site?.live
    ? ["Your website is live", shownUrl(site.slug!), ""]
    : site
      ? ["Your website is waiting for you", offer.yearly ? `Everything you added is saved. Pay ${price} once to put it live.` : "Everything you added is saved. It can go live with the 12-month GymScribe plan.", "Continue"]
      : offer.yearly
        ? ["You can get your own gym website", `You are a 12-month member. Make it, see it, and pay ${price} once only if you like it.`, "Make my website"]
        : ["Get your own gym website", `For gyms on the 12-month GymScribe plan, ${price} once. Making it and seeing it is free.`, "See how it looks"];

  return (
    <section aria-label="Your website" className="mt-3 grid overflow-hidden rounded-card border border-line bg-panel sm:grid-cols-[13rem_1fr]">
      <Image src={`/build-your-website/img/${site?.template ?? "iron"}-hero.webp`} alt="" width={640} height={400} unoptimized className="h-28 w-full object-cover sm:h-full" />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 p-5">
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="text-lg font-normal">{title}</h2>
          <p className="mt-1 text-sm break-words text-muted">{text}</p>
        </div>
        {site?.live ? (
          <div className="flex flex-wrap gap-3">
            <a href={siteUrl(site.slug!)} target="_blank" rel="noopener" className={buttonClass()}>Open<span className="sr-only"> your website (in a new tab)</span></a>
            <ShareLink url={siteUrl(site.slug!)} gym={gym} short />
          </div>
        ) : (
          <ButtonLink href={site ? "/website#look" : "/website"} variant={offer.yearly || site ? "primary" : "secondary"}>{button}</ButtonLink>
        )}
      </div>
    </section>
  );
}
