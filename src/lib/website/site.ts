import { formatDate, formatMoney, todayInIndia } from "@/lib/format";
import { site as gymscribe } from "@/lib/site";
import { cleanContent, isColor, isTemplate, tenDigits } from "./content";
import type { Site, SitePlan } from "./html";
import { gymPage } from "./layout";

/** What get_gym_website gives for a website that is on. */
export type WebsiteRow = {
  folder: string; slug: string; template: string; color: number; content: unknown;
  gym_name: string; phone: string | null; address: string | null; city: string | null;
  plans: { plan_name: string; duration_months: number; price: number; description: string | null }[];
};

export const render = gymPage;

/**
 * Set NEXT_PUBLIC_GYM_SITES_HOST to gymscribe.in once *.gymscribe.in reaches this website. Until then every
 * website still works, at gymscribe.in/site/name.
 */
const host = process.env.NEXT_PUBLIC_GYM_SITES_HOST;
export const sitesHost = host || `${new URL(gymscribe.url).host}/site/`;
export const siteUrl = (slug: string) => (host ? `${new URL(gymscribe.url).protocol}//${slug}.${host}` : `${gymscribe.url}/site/${slug}`);
/** The two halves around the name, for the address box: "" and ".gymscribe.in", or "gymscribe.in/site/" and "". */
export const addressParts = host ? (["", `.${host}`] as const) : ([sitesHost, ""] as const);
export const shownUrl = (slug: string) => addressParts.join(slug);

/** The gym's plans, shortest first, with only what a visitor may see. */
export const websitePlans = (plans: WebsiteRow["plans"]): WebsiteRow["plans"] =>
  plans.map(({ plan_name, duration_months, price, description }) => ({ plan_name, duration_months, price, description })).sort((a, b) => a.duration_months - b.duration_months || a.price - b.price);

export function sitePlans(plans: WebsiteRow["plans"]): SitePlan[] {
  const monthly = (p: WebsiteRow["plans"][number]) => p.price / Math.max(1, p.duration_months);
  const lowest = Math.min(...plans.map(monthly));
  let found = plans.length < 2;
  return plans.map((p) => {
    const best = !found && p.duration_months > 1 && monthly(p) === lowest;
    found ||= best;
    return {
      name: p.plan_name, price: formatMoney(p.price), note: (p.description ?? "").trim(), best, months: p.duration_months,
      perMonth: p.duration_months > 1 ? `${formatMoney(Math.round(monthly(p)))} a month` : "",
    };
  });
}

/** Builds a gym's page from its own data only. Nothing from the samples is ever filled in. */
export function gymSite(row: WebsiteRow, supabaseUrl: string, mode: "live" | "preview" | "embed"): Site {
  const content = cleanContent(row.content);
  const file = (name: string) => `${supabaseUrl}/storage/v1/object/public/gym_websites/${row.folder}/${name}`;
  const withPhoto = <T extends { photo: string }>(p: T) => ({ ...p, photo: p.photo && file(p.photo) });
  const over = !!content.deal_until && content.deal_until < todayInIndia();
  const phone = content.phone || tenDigits(row.phone ?? "");
  const city = content.city || (row.city ?? "").trim();
  return {
    ...content,
    template: isTemplate(row.template) ? row.template : "iron",
    color: isColor(row.color) ? row.color : 0,
    gym: row.gym_name.trim(),
    // Without a number there is nothing to call, so the form is what is left
    contact: phone ? content.contact : ["form"],
    mode, city,
    deal: over ? "" : content.deal,
    deal_until: content.deal_until && formatDate(content.deal_until),
    coaches: content.coaches.map(withPhoto),
    results: content.results.map(withPhoto),
    awards: content.awards.map(withPhoto),
    owner: withPhoto(content.owner),
    url: siteUrl(row.slug),
    intro: content.intro || `Your gym in ${city || "the neighbourhood"}. See our plans, or contact us.`,
    address: content.address || (row.address ?? "").trim(),
    phone,
    plans: sitePlans(row.plans),
    photos: content.photos.map((name, i) => ({ src: file(name), alt: `${row.gym_name.trim()}, photo ${i + 1}` })),
    logo: content.logo && file(content.logo),
  };
}
