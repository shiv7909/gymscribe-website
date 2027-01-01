"use server";

import { friendlyError } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/server";
import { ENQUIRY_STATUS, type ActionResult, type EnquiryStatus } from "@/lib/types";

const GONE = { error: "This enquiry is already deleted." };

/** Says what came of an enquiry. The database lets an owner touch only their own gym's. */
export async function markEnquiry(id: string, status: EnquiryStatus): Promise<ActionResult> {
  if (!Object.hasOwn(ENQUIRY_STATUS, status)) return { error: "Choose one from the list." };
  const supabase = await getSupabase();
  const { data, error } = await supabase.from("website_enquiries").update({ status }).eq("id", id).select("name");
  if (error) return { error: friendlyError(error) };
  return data.length ? { notice: `${data[0].name}: ${ENQUIRY_STATUS[status]}` } : GONE;
}

export async function deleteEnquiry(id: string): Promise<ActionResult> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from("website_enquiries").delete().eq("id", id).select("name");
  if (error) return { error: friendlyError(error) };
  return data.length ? { notice: "Enquiry deleted", href: "/enquiries" } : GONE;
}
