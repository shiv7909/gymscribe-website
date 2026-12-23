import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getSupabase, getUser } from "@/lib/supabase/server";
import type { AppPlan, GymProfile, GymStatus, Plan } from "@/lib/types";

/** Plan status of the signed-in owner's gym. Sends people to sign in when needed. */
export const getGymStatus = cache(async (): Promise<GymStatus> => {
  if (!(await getUser())) redirect("/login");
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("get_my_gym_status");
  if (error) throw new Error(error.message);
  if (!data[0]) throw new Error("get_my_gym_status returned nothing");
  return data[0];
});

/** Same, for pages that only make sense once the gym has been set up. */
export const requireGym = cache(async (): Promise<GymStatus> => {
  const status = await getGymStatus();
  if (!status.has_profile) redirect("/onboarding");
  return status;
});

export const getGymProfile = cache(async (): Promise<GymProfile> => {
  const { gym_id } = await requireGym();
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from("gym_profiles")
    .select("*")
    .eq("id", gym_id)
    .single();
  if (error) throw new Error(error.message);
  return data;
});

export async function getPlans({ activeOnly = false } = {}): Promise<Plan[]> {
  const { gym_id } = await requireGym();
  const supabase = await getSupabase();
  let query = supabase.from("gym_membership_plans").select("*").eq("gym_profile_id", gym_id);
  if (activeOnly) query = query.eq("is_active", true);
  const { data, error } = await query.order("price");
  if (error) throw new Error(error.message);
  return data;
}

export async function getAppPlans(): Promise<AppPlan[]> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("get_app_plans");
  if (error) throw new Error(error.message);
  return data;
}
