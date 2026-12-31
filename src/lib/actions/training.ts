"use server";

import { friendlyError } from "@/lib/errors";
import { text } from "@/lib/form";
import { getSupabase } from "@/lib/supabase/server";
import { readWeek } from "@/lib/training";
import type { ActionResult } from "@/lib/types";

/** Personal training is only for the owner to see. Nothing here sends a message. */

const NO_WEEK = { error: "Fill in the week again. Something in it couldn't be read." };

/** Makes a plan, or changes the one with this id. */
export async function saveTraining(planId: string | null, form: FormData): Promise<ActionResult> {
  const week = readWeek(text(form, "week"));
  const weeks = Number(text(form, "weeks"));
  if (!week) return NO_WEEK;
  if (!week.some((day) => day.title)) return { error: "Fill in at least one training day." };
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 52) return { error: "Choose from 1 to 52 weeks." };

  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("save_training_plan", {
    ...(planId ? { p_plan_id: planId } : { p_member_id: text(form, "member_id") }),
    p_name: text(form, "name"),
    p_trainer: text(form, "trainer") || undefined,
    p_session_time: text(form, "session_time") || undefined,
    p_start_date: text(form, "start_date"),
    p_weeks: weeks,
    p_week: week,
  });
  if (error) return { error: friendlyError(error) };
  return { notice: planId ? "Training plan saved" : "Training plan made", href: `/training/plan?id=${data}` };
}

/** Makes one week different, or the same as the others again. */
export async function saveTrainingWeek(planId: string, number: number, form: FormData): Promise<ActionResult> {
  const reset = text(form, "fix") === "same";
  const week = readWeek(text(form, "week"));
  if (!reset && !week) return NO_WEEK;
  const supabase = await getSupabase();
  const { error } = await supabase.rpc("save_training_week", { p_plan_id: planId, p_number: number, ...(!reset && { p_week: week! }) });
  if (error) return { error: friendlyError(error) };
  return { notice: reset ? `Week ${number} is the same as the others` : `Week ${number} saved`, href: `/training/plan?id=${planId}&week=${number}` };
}

/** Done, missed, or null to clear it. */
export async function markTraining(planId: string, day: string, done: boolean | null): Promise<ActionResult> {
  const supabase = await getSupabase();
  const { error } = await supabase.rpc("mark_training", { p_plan_id: planId, p_day: day, p_done: done ?? undefined });
  return error ? { error: friendlyError(error) } : {};
}

export async function stopTraining(planId: string): Promise<ActionResult> {
  const supabase = await getSupabase();
  const { error } = await supabase.rpc("stop_training", { p_plan_id: planId });
  if (error) return { error: friendlyError(error) };
  return { notice: "Training plan stopped", href: `/training/plan?id=${planId}` };
}
