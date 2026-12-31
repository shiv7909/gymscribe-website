"use server";

import { requireGym } from "@/lib/data/gym";
import { SUPABASE_URL } from "@/lib/env";
import { friendlyError } from "@/lib/errors";
import { amount, isAmount, text } from "@/lib/form";
import { formatMoney } from "@/lib/format";
import { isOwnFile, storageRef } from "@/lib/storage";
import { getSupabase } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

const BAD_AMOUNT = { error: "Enter amounts as numbers, zero or more." };

/** Accepts a photo link only if it is in this gym's own folder. */
async function photoFrom(form: FormData) {
  const url = text(form, "photo_url");
  if (!url) return undefined;
  const { gym_id } = await requireGym();
  return isOwnFile(url, SUPABASE_URL, "members", gym_id) ? url : undefined;
}

export async function addMember(form: FormData): Promise<ActionResult> {
  const paid = amount(form, "amount_paid");
  const discount = amount(form, "discount");
  if (!isAmount(paid) || !isAmount(discount)) return BAD_AMOUNT;

  const name = text(form, "name");
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("add_member", {
    p_name: name,
    p_phone: text(form, "phone"),
    p_gym_plan_id: text(form, "plan_id"),
    p_amount_paid: paid ?? 0,
    p_discount: discount ?? 0,
    p_start_date: text(form, "start_date") || undefined,
    p_gender: text(form, "gender") || undefined,
    p_dob: text(form, "dob") || undefined,
    p_address: text(form, "address") || undefined,
    p_notes: text(form, "notes") || undefined,
    p_photo_url: await photoFrom(form),
  });
  if (error) return { error: friendlyError(error) };
  const { member_id } = data as { member_id: string };
  return { notice: `${name} added`, href: `/members/${member_id}` };
}

export async function updateMember(id: string, form: FormData): Promise<ActionResult> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("update_member_details", {
    p_member_id: id,
    p_name: text(form, "name"),
    p_phone: text(form, "phone"),
    p_gender: text(form, "gender") || undefined,
    p_dob: text(form, "dob") || undefined,
    p_address: text(form, "address") || undefined,
    p_notes: text(form, "notes") || undefined,
    p_profile_url: await photoFrom(form),
  });
  if (error) return { error: friendlyError(error) };

  // The replaced photo is no longer used. If removing it fails, the edit still stands.
  const old = storageRef(data[0]?.old_profile_url, SUPABASE_URL);
  if (old?.bucket === "members") await supabase.storage.from("members").remove([old.path]);

  return { notice: "Changes saved", href: `/members/${id}` };
}

export async function renewMember(id: string, form: FormData): Promise<ActionResult> {
  const paid = amount(form, "amount_paid");
  const discount = amount(form, "discount");
  if (!isAmount(paid) || !isAmount(discount)) return BAD_AMOUNT;

  const supabase = await getSupabase();
  const { error } = await supabase.rpc("renew_member", {
    p_member_id: id,
    p_gym_plan_id: text(form, "plan_id"),
    p_amount_paid: paid ?? 0,
    p_discount: discount ?? 0,
    p_start_date: text(form, "start_date") || undefined,
  });
  if (error) return { error: friendlyError(error) };
  return { notice: "Membership renewed", href: `/members/${id}` };
}

export async function recordPayment(memberId: string, form: FormData): Promise<ActionResult> {
  const value = amount(form, "amount");
  if (value === undefined || !isAmount(value) || value === 0) {
    return { error: "Enter an amount above zero." };
  }
  const supabase = await getSupabase();
  const { error } = await supabase.rpc("record_member_payment", {
    p_subscription_id: text(form, "subscription_id"),
    p_amount: value,
    p_payment_date: text(form, "payment_date") || undefined,
  });
  if (error) return { error: friendlyError(error) };
  return { notice: `Payment of ${formatMoney(value)} recorded`, href: `/members/${memberId}` };
}

/**
 * Deletes a member for good: their photo, WhatsApp message history, and then the member, which takes their memberships,
 * payments, corrections and training plans along. The database lets an owner delete only their own gym's members.
 */
export async function deleteMember(id: string): Promise<ActionResult> {
  const { gym_id } = await requireGym();
  const supabase = await getSupabase();
  const { data: member, error: missing } = await supabase.from("members").select("name, profile_url").eq("id", id).eq("gym_profile_id", gym_id).maybeSingle();
  if (missing) return { error: friendlyError(missing) };
  if (!member) return { error: "This member is already deleted." };

  // The photo goes first. Once the member is gone, nothing would say which photo was theirs.
  // The phone app has used more than one folder, so the storage rules decide what is this gym's own.
  const photo = storageRef(member.profile_url, SUPABASE_URL);
  if (photo?.bucket === "members") {
    const { error } = await supabase.storage.from("members").remove([photo.path]);
    if (error) return { error: "Couldn't delete the photo, so nothing was deleted. Try again." };
  }
  // The history doesn't go along with the member by itself, and it would stop the delete.
  const history = await supabase.from("message_logs").delete().eq("member_id", id).eq("gym_profile_id", gym_id);
  if (history.error) return { error: friendlyError(history.error) };
  const { data: gone, error } = await supabase.from("members").delete().eq("id", id).eq("gym_profile_id", gym_id).select("id");
  if (error) return { error: friendlyError(error) };
  if (!gone.length) return { error: "Couldn't delete this member. Try again." };
  return { notice: `${member.name} deleted`, href: "/members" };
}

/** Changes a wrong payment, or removes one that was never made. */
export async function correctPayment(memberId: string, paymentId: string, form: FormData): Promise<ActionResult> {
  const remove = text(form, "fix") === "remove";
  const value = amount(form, "amount");
  if (!remove && (value === undefined || !isAmount(value) || value === 0)) return { error: "Enter an amount above zero." };

  const supabase = await getSupabase();
  const { error } = await supabase.rpc("correct_member_payment", {
    p_payment_id: paymentId,
    ...(remove ? { p_remove: true } : { p_amount: value, p_payment_date: text(form, "payment_date") || undefined }),
  });
  if (error) return { error: friendlyError(error) };
  return { notice: remove ? "Payment removed" : "Payment corrected", href: `/members/${memberId}` };
}

/** Changes the plan, start date or discount of the current membership, or undoes a renewal. */
export async function correctMembership(memberId: string, subscriptionId: string, form: FormData): Promise<ActionResult> {
  const undo = text(form, "fix") === "undo";
  const discount = amount(form, "discount");
  if (!undo && !isAmount(discount)) return BAD_AMOUNT;

  const supabase = await getSupabase();
  const { error } = undo
    ? await supabase.rpc("undo_renewal", { p_subscription_id: subscriptionId })
    : await supabase.rpc("correct_membership", {
        p_subscription_id: subscriptionId,
        p_gym_plan_id: text(form, "plan_id") || undefined, // left empty for the plan they have
        p_start_date: text(form, "start_date") || undefined,
        p_discount: discount ?? 0,
      });
  if (error) return { error: friendlyError(error) };
  return { notice: undo ? "Renewal undone" : "Membership corrected", href: `/members/${memberId}` };
}

/** Marks a member as left, after saving any days they trained since the plan ended. */
export async function markLeft(id: string, form: FormData): Promise<ActionResult> {
  const trained = text(form, "trained") === "yes";
  const charge = trained ? (amount(form, "extra_amount") ?? 0) : 0;
  const paid = trained ? (amount(form, "amount_paid") ?? 0) : 0;
  const lastDay = text(form, "last_day");
  if (!isAmount(charge) || !isAmount(paid)) return BAD_AMOUNT;
  if (trained && !lastDay) return { error: "Enter the last day they came." };

  const supabase = await getSupabase();
  const { error } = await supabase.rpc("mark_member_left", {
    p_member_id: id,
    ...(trained && { p_last_day: lastDay, p_extra_amount: charge, p_amount_paid: paid }),
  });
  if (error) return { error: friendlyError(error) };
  return { notice: "Member marked as left", href: `/members/${id}` };
}

/** Settles extra days, with or without a concession, and starts a new plan. All of it saves, or none. */
export async function rejoinMember(id: string, form: FormData): Promise<ActionResult> {
  const extraPaid = amount(form, "extra_paid");
  const paid = amount(form, "amount_paid");
  const discount = amount(form, "discount");
  if (extraPaid === undefined || !isAmount(extraPaid) || !isAmount(paid) || !isAmount(discount)) return BAD_AMOUNT;

  const supabase = await getSupabase();
  const { error } = await supabase.rpc("rejoin_member", {
    p_member_id: id,
    p_gym_plan_id: text(form, "plan_id"),
    p_extra_paid: extraPaid,
    p_amount_paid: paid ?? 0,
    p_discount: discount ?? 0,
    p_start_date: text(form, "start_date") || undefined,
  });
  if (error) return { error: friendlyError(error) };
  return { notice: "Member rejoined", href: `/members/${id}` };
}
