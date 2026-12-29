import type { NextRequest } from "next/server";
import { getGymProfile, getPlans } from "@/lib/data/gym";
import { getWebsite, getWebsiteOffer } from "@/lib/data/website";
import type { WebsiteOffer } from "@/lib/data/website";
import { SUPABASE_URL } from "@/lib/env";
import { formatMoney } from "@/lib/format";
import { isColor, isTemplate } from "@/lib/website/content";
import { gymSite, render } from "@/lib/website/site";

const buyLabel = ({ yearly, price, plan }: WebsiteOffer) => (yearly || !plan ? formatMoney(price) : `${formatMoney(price + plan.price)} with 12 months`);

/** Shows an owner their own website with everything they have added so far, before or after paying. */
export async function GET(request: NextRequest) {
  const asked = request.nextUrl.searchParams;
  const [gym, plans, saved] = await Promise.all([getGymProfile(), getPlans({ activeOnly: true }), getWebsite()]);
  const template = asked.get("template");
  const color = Number(asked.get("color") ?? NaN);
  const trial = asked.get("trial");
  const price = saved?.paid_at ? undefined : buyLabel(await getWebsiteOffer());
  const site = gymSite(
    {
      folder: gym.id, slug: saved?.slug ?? "preview", gym_name: gym.gym_name, phone: gym.phone, address: gym.address, city: gym.city,
      template: isTemplate(template) ? template : (saved?.template ?? "iron"),
      color: isColor(color) ? color : (saved?.color ?? 0),
      content: { ...(saved?.content as object), ...(trial !== null && { trial: trial === "1" }) },
      plans: plans.toSorted((a, b) => a.duration_months - b.duration_months || a.price - b.price),
    },
    SUPABASE_URL, "preview",
  );
  return new Response(render({ ...site, price }), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } });
}
