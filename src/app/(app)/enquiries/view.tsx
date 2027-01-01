"use client";

import { Phone } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { useData, useRefresh } from "@/components/app-data";
import { ChatLink } from "@/components/chat-link";
import { Dialog } from "@/components/dialog";
import { FilterTabs } from "@/components/filter-tabs";
import { Waiting } from "@/components/loading";
import { ShallowLink } from "@/components/shallow-link";
import { useToast } from "@/components/toast";
import { Badge, buttonClass, ButtonLink, EmptyState, PageHeader, type Tone } from "@/components/ui";
import { deleteEnquiry, markEnquiry } from "@/lib/actions/enquiries";
import { formatTime } from "@/lib/format";
import { withParams } from "@/lib/params";
import { ENQUIRY_STATUS, type Enquiry, type EnquiryStatus } from "@/lib/types";

const STATUSES = Object.keys(ENQUIRY_STATUS) as EnquiryStatus[];
const TONES: Record<EnquiryStatus, Tone> = { new: "warn", called: "neutral", joined: "good", closed: "neutral" };
const EMPTY: Record<EnquiryStatus | "all", string> = {
  new: "No one is waiting for a call", called: "No one is marked as called", joined: "No one has joined from your website yet",
  closed: "No one is marked as not joining", all: "No enquiries yet",
};

/** What people sent from the form on the gym's website, and what came of it. */
export function EnquiriesView() {
  const params = useSearchParams();
  const wanted = params.get("show") ?? "new";
  const show = wanted === "all" || Object.hasOwn(ENQUIRY_STATUS, wanted) ? (wanted as EnquiryStatus | "all") : "new";
  const [status, list] = [useData("status"), useData("enquiries")];
  if (!status.data || !list.data) return <><PageHeader title="Enquiries" /><Waiting on={[status, list]} size="part" /></>;

  const { live, rows } = list.data;
  if (!live && !rows.length)
    return (
      <>
        <PageHeader title="Enquiries" />
        <EmptyState title="Enquiries come from your gym website" action={<ButtonLink href="/website">See the gym website</ButtonLink>}>
          People fill in a form on your website, and you see their name and number here. Your gym doesn&apos;t have a live website yet.
        </EmptyState>
      </>
    );

  const seen = show === "all" ? rows : rows.filter((row) => row.status === show);
  const path = (key: string) => withParams("/enquiries", { show: key === "new" ? undefined : key });
  const going = rows.find((row) => row.id === params.get("delete"));
  return (
    <>
      <PageHeader title="Enquiries" description="People who filled in the form on your website." />
      <div className="mb-6">
        <FilterTabs
          label="Choose a list"
          tabs={[...STATUSES, "all" as const].map((key) => ({
            label: key === "all" ? "All" : ENQUIRY_STATUS[key], href: path(key), current: key === show,
            count: key === "all" ? rows.length : rows.filter((row) => row.status === key).length,
          }))}
        />
      </div>
      {seen.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-panel">
          {seen.map((row) => <Row key={row.id} row={row} expired={status.data!.is_expired} deleteHref={withParams("/enquiries", { show: show === "new" ? undefined : show, delete: row.id })} />)}
        </ul>
      ) : (
        <EmptyState title={EMPTY[show]}>{rows.length ? undefined : "When someone fills in the form on your website, they show here."}</EmptyState>
      )}
      {going && (
        <Dialog title={`Delete ${going.name}’s enquiry?`} closeHref={path(show)}>
          <p className="mb-6">Their name, number and message are deleted. This can&apos;t be undone.</p>
          <ActionForm action={deleteEnquiry.bind(null, going.id)} submitLabel="Delete" pendingLabel="Deleting…" variant="danger" cancelLabel="Keep it">{null}</ActionForm>
        </Dialog>
      )}
    </>
  );
}

function Row({ row, expired, deleteHref }: { row: Enquiry; expired: boolean; deleteHref: string }) {
  const toast = useToast();
  const refresh = useRefresh();
  const [next, setNext] = useState<EnquiryStatus>(); // shown at once, while it is being saved

  async function mark(status: EnquiryStatus) {
    setNext(status);
    const result = await markEnquiry(row.id, status).catch(() => ({ error: "Couldn't reach the server. Check your connection and try again.", notice: undefined }));
    if (!result.error) await refresh();
    toast(result.error ?? result.notice!);
    setNext(undefined);
  }

  const number = `${row.phone.slice(0, 5)} ${row.phone.slice(5)}`;
  return (
    <li className="p-4 lg:px-6 lg:py-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="min-w-0 text-base font-bold break-words">{row.name}</h2>
        <Badge tone={TONES[row.status]}>{ENQUIRY_STATUS[row.status]}</Badge>
        <span className="num text-sm text-muted sm:ml-auto">{formatTime(row.created_at)}</span>
      </div>
      <p className="num mt-1 text-lg text-ink">{number}</p>
      <p className="mt-1 text-sm break-words">{[row.topic, row.plan && `${row.plan} plan`].filter(Boolean).join(", ")}</p>
      {row.message && <p className="mt-2 w-fit max-w-prose rounded-control bg-surface px-4 py-2.5 text-sm break-words whitespace-pre-line text-ink">{row.message}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <a href={`tel:+91${row.phone}`} className={buttonClass("primary", true)}><Phone size={16} aria-hidden="true" />Call<span className="sr-only"> {row.name}</span></a>
        <ChatLink name={row.name} phone={row.phone} />
        {row.status !== "joined" && <ButtonLink href={`/members/new?enquiry=${row.id}`} variant="secondary" small off={expired}>Add member</ButtonLink>}
        <label className="flex min-h-11 items-center gap-2 text-sm text-muted">
          Mark as
          <select value={next ?? row.status} disabled={!!next} onChange={(e) => void mark(e.target.value as EnquiryStatus)} className="min-h-11 rounded-control border border-control bg-field px-3 text-ink">
            {STATUSES.map((one) => <option key={one} value={one}>{ENQUIRY_STATUS[one]}</option>)}
          </select>
        </label>
        <ShallowLink href={deleteHref} className="inline-flex min-h-11 items-center px-1 text-sm font-bold text-bad-active">Delete<span className="sr-only"> {row.name}</span></ShallowLink>
      </div>
    </li>
  );
}
