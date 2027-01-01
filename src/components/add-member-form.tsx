"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRefresh } from "@/components/app-data";
import { MemberFields, usePhotoUpload } from "@/components/member-form";
import { PlanFields } from "@/components/plan-fields";
import { useToast } from "@/components/toast";
import { Avatar, Button, ButtonLink, Card, DataList, FormError } from "@/components/ui";
import { markEnquiry } from "@/lib/actions/enquiries";
import { addMember } from "@/lib/actions/members";
import { addMonths, formatDate, formatMoney, todayInIndia } from "@/lib/format";
import { withParams } from "@/lib/params";
import type { Enquiry, Plan } from "@/lib/types";

/**
 * Fill in, look it over, then save. Nothing is saved before "Confirm and save". The form stays on the page
 * behind the review, so going back finds everything as it was, the photo too.
 */
export function AddMemberForm({ gymId, plans, enquiry }: {
  gymId: string; plans: Plan[];
  /** From the gym's website. Saving marks it as joined. */
  enquiry?: Enquiry;
}) {
  const router = useRouter();
  const toast = useToast();
  const refresh = useRefresh();
  const uploadPhoto = usePhotoUpload(gymId);
  const [entered, setEntered] = useState<FormData>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  /** Changes at once, unlike state, so a double tap can't save twice. */
  const busy = useRef(false);
  // In the address, so the phone's back button goes from the review to the form.
  const reviewing = useSearchParams().get("step") === "review" && !!entered;

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    setEntered(new FormData(event.currentTarget));
    window.history.pushState(null, "", withParams("/members/new", { step: "review", enquiry: enquiry?.id }));
  }

  async function save() {
    if (busy.current || !entered) return;
    busy.current = true;
    setSaving(true);
    setError(undefined);
    const stop = (message: string) => {
      busy.current = false;
      setSaving(false);
      setError(message);
    };

    const form = new FormData();
    entered.forEach((value, key) => form.append(key, value));
    try {
      await uploadPhoto(form);
    } catch (e) {
      return stop(e instanceof Error ? e.message : "Couldn't upload the photo. Try again.");
    }
    let result;
    try {
      result = await addMember(form);
    } catch {
      return stop("Couldn't reach the server. Check your connection, then see if the member is in your list before trying again.");
    }
    if (result.error) return stop(result.error);
    // The member is saved whatever happens here. The owner can still mark the enquiry by hand.
    if (enquiry) await markEnquiry(enquiry.id, "joined").catch(() => {});
    await refresh(result.href);
    toast(result.notice!);
    router.replace(result.href!); // still "Saving…" until the member's page is there
  }

  return (
    <>
      <form onSubmit={review} onKeyDown={nextField} hidden={reviewing} className="space-y-5">
        <MemberFields person={enquiry}>
          <PlanFields plans={plans} startHint="Leave empty to start today." />
        </MemberFields>
        <div className="flex flex-wrap gap-3 pt-1">
          <Button type="submit" className="max-sm:grow">Review</Button>
          <ButtonLink href="/members" variant="secondary">Cancel</ButtonLink>
        </div>
      </form>
      {reviewing && (
        <Review entered={entered} plans={plans} saving={saving} error={error} onSave={save} onEdit={() => window.history.back()} />
      )}
    </>
  );
}

/** Enter, or Next on a phone's keyboard, goes to the next field. It never submits the form. */
function nextField(event: KeyboardEvent<HTMLFormElement>) {
  const field = event.target as HTMLElement;
  if (event.key !== "Enter" || event.nativeEvent.isComposing || !field.matches("input:not([type=file])")) return;
  event.preventDefault();
  const fields = [...event.currentTarget.querySelectorAll<HTMLElement>("input:not([type=file], [type=hidden]), select, textarea")];
  fields[fields.indexOf(field) + 1]?.focus();
}

function Review({ entered, plans, saving, error, onSave, onEdit }: {
  entered: FormData; plans: Plan[]; saving: boolean; error?: string; onSave: () => void; onEdit: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [photo, setPhoto] = useState<string>();
  const value = (name: string) => String(entered.get(name) ?? "").trim();
  const file = entered.get("photo");

  // The heading, not the button, so a key pressed twice can't save.
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!(file instanceof File) || !file.size) return;
    const url = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the link has to be let go of again
    setPhoto(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const plan = plans.find((p) => p.id === value("plan_id"));
  const price = Number(plan?.price ?? 0);
  const [discount, paid] = [Number(value("discount")) || 0, Number(value("amount_paid")) || 0];
  const total = Math.max(0, price - discount);
  const start = value("start_date") || todayInIndia();
  const name = value("name");

  return (
    <div className="space-y-4">
      <h2 ref={heading} tabIndex={-1} className="text-lg outline-none">Check the details, then save</h2>
      <Card>
        <div className="mb-5 flex items-center gap-4">
          <Avatar name={name} src={photo} size={64} />
          <p className="min-w-0 text-xl break-words text-ink">{name}</p>
        </div>
        <DataList
          rows={[
            ["Phone", value("phone")],
            ["Gender", value("gender") || "Not set"],
            ["Date of birth", formatDate(value("dob") || null)],
            ["Address", value("address") || "Not set"],
            ["Notes", value("notes") || "None"],
          ]}
        />
      </Card>
      <Card title="Plan and payment">
        <DataList
          rows={[
            ["Plan", plan?.plan_name ?? "Not set"],
            ["Starts", formatDate(start)],
            ["Ends", formatDate(addMonths(start, plan?.duration_months ?? 0))],
            ["Price", formatMoney(price)],
            ["Discount", formatMoney(discount)],
            ["Total", formatMoney(total)],
            ["Paid now", formatMoney(paid)],
            ["Still due", <span key="due" className={total > paid ? "text-warn" : undefined}>{formatMoney(Math.max(0, total - paid))}</span>],
          ]}
        />
      </Card>
      <p className="text-sm text-muted">Once you save, the member gets a welcome message on WhatsApp automatically.</p>
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-3" aria-busy={saving}>
        <Button busy={saving} onClick={onSave} className="max-sm:grow">{saving ? "Saving…" : "Confirm and save"}</Button>
        <Button variant="secondary" disabled={saving} onClick={onEdit}>Edit</Button>
      </div>
    </div>
  );
}
