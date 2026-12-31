"use server";

import { refresh, revalidatePath, updateTag } from "next/cache";
import { requireGym } from "@/lib/data/gym";
import { getWebsite } from "@/lib/data/website";
import { friendlyError } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/server";
import { cleanContent, filesOf, isColor, isTemplate, type Content } from "@/lib/website/content";

type Look = { template: string; color: number };
/** `saved` can come with an error: everything was kept except the one thing that needs fixing. */
export type Saved = { saved: boolean; error?: string };

const save = async (look: Look, slug: string | null, content: Content) => {
  if (!isTemplate(look?.template) || !isColor(look.color)) return { error: "Choose a template and a colour." };
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("save_my_website", { p_template: look.template, p_color: look.color, p_slug: slug, p_content: content });
  return error ? { error: friendlyError(error) } : { site: data as { slug: string; live: boolean } };
};

/** Links and numbers that can't be used, said plainly instead of quietly dropped. */
const problem = (typed: Content, content: Content) =>
  ([["phone", "Enter a 10-digit phone number."], ["map", "Use a Google Maps link. Open your gym in Google Maps, tap Share and copy the link."],
    ["instagram", "Enter your Instagram name, like irontemple."], ["youtube", "Use a link to your YouTube video or channel."]] as const)
    .find(([key]) => String(typed?.[key] ?? "").trim() && !content[key])?.[1];

/** Deletes photos no longer on the website. New ones are left alone: they may still be on their way into the form. */
async function tidy(gymId: string, content: Content) {
  const files = (await getSupabase()).storage.from("gym_websites");
  const { data } = await files.list(gymId, { limit: 100 });
  const old = Date.now() - 10 * 60_000;
  const unused = (data ?? []).filter((f) => f.id && f.created_at && Date.parse(f.created_at) < old && !filesOf(content).includes(f.name));
  if (unused.length) await files.remove(unused.map((f) => `${gymId}/${f.name}`));
}

/** Before paying: keeps what the owner has made so far. The address is only checked when they are about to pay. */
export async function saveDraft(look: Look, typed: Content, address?: string): Promise<Saved> {
  const [{ gym_id }, saved] = await Promise.all([requireGym(), getWebsite()]);
  if (saved?.paid_at) return { saved: false, error: "Your website is live now. Open this page again to change it." };
  const content = cleanContent(typed);
  const { error } = await save(look, address === undefined ? null : String(address), content);
  if (error) return { saved: false, error };
  await tidy(gym_id, content);
  refresh(); // or the back button would bring back the page as it was before this
  return { saved: true, error: problem(typed, content) };
}

/** After paying: changes the website. Visitors see it straight away. */
export async function updateWebsite(look: Look, typed: Content): Promise<Saved> {
  const [{ gym_id }, saved] = await Promise.all([requireGym(), getWebsite()]);
  if (!saved?.paid_at) return { saved: false, error: "Pay for your website first." };
  const content = cleanContent(typed);
  const wrong = problem(typed, content);
  if (wrong) return { saved: false, error: wrong };
  const { error, site } = await save(look, saved.slug, content);
  if (error || !site) return { saved: false, error };
  updateTag(`gym-site-${site.slug}`);
  revalidatePath("/website");
  await tidy(gym_id, content);
  return { saved: true };
}
