import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import { h } from "@/lib/website/html";
import { gymSite, render, type WebsiteRow } from "@/lib/website/site";

/**
 * A gym's own website. Kept for five minutes, so a busy site hardly touches the database, and made again
 * at once when the owner saves. A plan that ends or is renewed shows here within the same five minutes.
 */
export const dynamic = "force-static";
export const revalidate = 300;
export const generateStaticParams = () => [];

const html = (body: string, status = 200) => new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });

const notice = (title: string, text: string) => h`<!DOCTYPE html>
<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${title}</title><link rel="icon" href="/assets/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/build-your-website/base.css"></head>
<body class="notice"><main><h1>${title}</h1><p>${text}</p><p><a href="https://gymscribe.in/website">I own this gym</a></p></main></body></html>`.text;

export async function GET(_: Request, { params }: RouteContext<"/site/[slug]">) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return html(notice("No gym here", "Check the address and try again."), 404);
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_gym_website`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ p_slug: slug }),
    // Saving clears this tag. Its path would not do: a page reached through a rewrite is filed under the path in the browser.
    next: { revalidate: 300, tags: [`gym-site-${slug}`] },
  });
  // An error here keeps the last good page up instead of replacing it.
  if (!res.ok) throw new Error(`get_gym_website answered ${res.status}`);
  const site = (await res.json()) as WebsiteRow | { off: true; gym_name: string } | null;
  if (!site) return html(notice("No gym here", "Check the address and try again."), 404);
  if ("off" in site) return html(notice(site.gym_name, "This website is switched off for now. Please call the gym or visit it."), 404);
  const send = { url: `${SUPABASE_URL}/rest/v1/rpc/send_website_enquiry`, key: SUPABASE_KEY, slug };
  return html(render({ ...gymSite(site, SUPABASE_URL, "live"), send }));
}
