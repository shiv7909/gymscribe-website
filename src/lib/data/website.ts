import "server-only";
import { cache } from "react";
import { updateTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { requireGym } from "@/lib/data/gym";
import { getSupabase } from "@/lib/supabase/server";

/** The signed-in owner's website, or null when they haven't started one. */
export const getWebsite = cache(async () => {
  const { gym_id } = await requireGym();
  const supabase = await getSupabase();
  const { data, error } = await supabase.from("gym_websites").select("slug, template, color, content, paid_at").eq("gym_profile_id", gym_id).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
});

/** `yearly`: this gym has a paid plan of any length, so it can buy the website now. If not, `plan` is the 12 months it can buy with it. */
export type WebsiteOffer = { price: number; yearly: boolean; plan: { id: string; name: string; price: number; days: number } | null };

export const getWebsiteOffer = cache(async () => {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("get_my_website_offer");
  if (error) throw new Error(error.message);
  return data as WebsiteOffer;
});

/** For the other pages. They must open even when this can't be read, so it gives null instead of an error. */
export async function getWebsiteState() {
  try {
    const [saved, offer] = await Promise.all([getWebsite(), getWebsiteOffer()]);
    return { offer, site: saved && { live: !!saved.paid_at, slug: saved.slug, template: saved.template } };
  } catch (error) {
    unstable_rethrow(error); // being sent to sign in is not a problem
    console.error("website state", (error as Error).message);
    return null;
  }
}
export type WebsiteState = NonNullable<Awaited<ReturnType<typeof getWebsiteState>>>;

/** The gym's public website is kept ready-made. After a change to the gym, its plans or its payments, this makes it again at once. */
export async function showOnWebsite() {
  const site = await getWebsite().catch(() => null);
  if (site?.slug) updateTag(`gym-site-${site.slug}`);
}
