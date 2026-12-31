"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireGym } from "@/lib/data/gym";
import { SUPABASE_URL } from "@/lib/env";
import { showOnWebsite } from "@/lib/data/website";
import { friendlyError } from "@/lib/errors";
import { amount, text } from "@/lib/form";
import { AFTER_SETUP, safeNext } from "@/lib/safe-next";
import { isOwnFile } from "@/lib/storage";
import { getSupabase, getUser } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

export async function createGym(form: FormData): Promise<ActionResult> {
  const phone = text(form, "phone").replace(/\D/g, "");
  if (phone.length < 10) return { error: "Enter a 10-digit mobile number." };
  const supabase = await getSupabase();
  const { error } = await supabase.rpc("create_gym_profile", {
    p_owner_name: text(form, "owner_name"),
    p_gym_name: text(form, "gym_name"),
    p_phone: phone,
    p_address: text(form, "address") || undefined,
  });
  if (error) return { error: friendlyError(error) };
  const store = await cookies();
  const next = safeNext(store.get(AFTER_SETUP)?.value);
  store.delete(AFTER_SETUP);
  return { href: next };
}

export async function updateGym(form: FormData): Promise<ActionResult> {
  const gym_name = text(form, "gym_name");
  const owner_name = text(form, "owner_name");
  const phone = text(form, "phone").replace(/\D/g, "");
  if (!gym_name || !owner_name) return { error: "Enter the gym name and the owner's name." };
  if (phone.length < 10) return { error: "Enter a 10-digit mobile number." };

  return updateProfile({ gym_name, owner_name, phone, address: text(form, "address") || null });
}

/** Only the name, from the website maker. */
export async function renameGym(name: string): Promise<ActionResult> {
  const gym_name = String(name).trim().slice(0, 80);
  if (!gym_name) return { error: "Enter the gym name." };
  return updateProfile({ gym_name });
}

export async function updateInvoice(form: FormData): Promise<ActionResult> {
  return updateProfile({
    address: text(form, "address") || null,
    city: text(form, "city") || null,
    invoice_footer_note: text(form, "invoice_footer_note") || null,
  });
}

export async function saveBranding(
  field: "logo_primary_url" | "signature_url",
  url: string,
): Promise<ActionResult> {
  const { gym_id } = await requireGym();
  if (field !== "logo_primary_url" && field !== "signature_url") return { error: "Unknown image." };
  if (!isOwnFile(url, SUPABASE_URL, "gym_branding", gym_id)) {
    return { error: "That image couldn't be saved. Upload it again." };
  }
  return updateProfile({ [field]: url });
}

async function updateProfile(fields: Record<string, string | null>): Promise<ActionResult> {
  const { gym_id } = await requireGym();
  const supabase = await getSupabase();
  const { error } = await supabase
    .from("gym_profiles")
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq("id", gym_id);
  if (error) return { error: friendlyError(error) };
  await showOnWebsite();
  refresh();
  return { notice: "Changes saved" };
}

export async function savePlan(id: string | null, form: FormData): Promise<ActionResult> {
  const plan_name = text(form, "plan_name");
  const price = amount(form, "price");
  const duration_months = amount(form, "duration_months");
  if (!plan_name) return { error: "Enter a plan name." };
  if (price === undefined || !(price >= 0)) return { error: "Enter a price of zero or more." };
  if (!Number.isInteger(duration_months) || duration_months! < 1) {
    return { error: "Enter the length in whole months, 1 or more." };
  }

  const { gym_id } = await requireGym();
  const supabase = await getSupabase();
  const fields = {
    plan_name,
    price,
    duration_months: duration_months!,
    description: text(form, "description") || null,
  };
  // plan_number is filled in by a database trigger, which the generated types can't show.
  const { error } = id
    ? await supabase
        .from("gym_membership_plans")
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("gym_profile_id", gym_id)
    : await supabase
        .from("gym_membership_plans")
        .insert({ ...fields, gym_profile_id: gym_id } as typeof fields & {
          gym_profile_id: string;
          plan_number: number;
        });
  if (error) {
    return {
      error:
        error.code === "23505" ? "You already have a plan with this name." : friendlyError(error),
    };
  }
  await showOnWebsite();
  refresh();
  return { notice: id ? "Plan updated" : "Plan created", href: "/plans" };
}

export async function setPlanActive(id: string, active: boolean): Promise<ActionResult> {
  const { gym_id } = await requireGym();
  const supabase = await getSupabase();
  const { error } = await supabase
    .from("gym_membership_plans")
    .update({ is_active: active })
    .eq("id", id)
    .eq("gym_profile_id", gym_id);
  if (error) return { error: friendlyError(error) };
  await showOnWebsite();
  refresh();
  return { notice: active ? "Plan is on sale again" : "Plan turned off" };
}

/** Signs out this browser only. The phone app stays signed in. */
export async function signOut() {
  const supabase = await getSupabase();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

export async function deleteAccount(form: FormData): Promise<ActionResult> {
  const { gym_id, gym_name } = await requireGym();
  if (text(form, "confirm") !== gym_name.trim()) {
    return { error: "Type the gym name exactly as shown." };
  }
  const user = await getUser();
  const supabase = await getSupabase();

  // Files go first: the storage rules need the gym profile to still exist.
  for (const id of [gym_id, user!.id]) {
    for (const [bucket, folder] of [
      ["members", id],
      ["members", `members/${id}`],
      ["gym_branding", id],
      ["gym_websites", id],
    ]) {
      const files = supabase.storage.from(bucket);
      for (;;) {
        const { data, error } = await files.list(folder);
        if (error) return { error: friendlyError(error) };
        const paths = data.filter((f) => f.id).map((f) => `${folder}/${f.name}`);
        if (!paths.length) break;
        const removed = await files.remove(paths);
        if (removed.error || !removed.data.length) {
          return { error: "Couldn't delete the stored photos. Your account has not been deleted." };
        }
      }
    }
  }

  const { error } = await supabase.rpc("delete_account");
  if (error) return { error: friendlyError(error) };
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
