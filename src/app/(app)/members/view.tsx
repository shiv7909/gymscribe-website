"use client";

import { useSearchParams } from "next/navigation";
import { useData, usePhotos } from "@/components/app-data";
import { FilterTabs } from "@/components/filter-tabs";
import { Waiting } from "@/components/loading";
import { MemberLink, MemberTableRow } from "@/components/member-link";
import { MemberSearch } from "@/components/member-search";
import { Avatar, Badge, ButtonLink, daysTone, EmptyState, PageHeader, statusTone } from "@/components/ui";
import { daysLeftLabel, formatDate, formatMoney, plural, statusLabel } from "@/lib/format";
import { filterMembers } from "@/lib/member-filter";
import { withParams } from "@/lib/params";
import type { MemberRow } from "@/lib/types";

const PAGE_SIZE = 20;
const STATUSES = ["Active", "Expired", "Inactive"];
const GENDERS = [["Male", "Men"], ["Female", "Women"], ["Other", "Other"]];

/** The whole list is on the phone, so searching, filtering and turning pages need no request. */
export function MembersView() {
  const params = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  const status = STATUSES.find((s) => s === params.get("status")) ?? "";
  const gender = GENDERS.find(([g]) => g === params.get("gender"))?.[0] ?? "";
  const wantedPage = Math.max(1, Math.floor(Number(params.get("page"))) || 1);
  const current = { q, status, gender };
  const href = (changes: Record<string, string | number>) => withParams("/members", { ...current, ...changes });

  const gym = useData("status");
  const list = useData(status === "Inactive" ? "left" : "members");
  const ready = gym.data && list.data;
  const is_expired = !!gym.data?.is_expired;
  const found = filterMembers(list.data ?? [], { q, status, gender });
  const total = found.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = wantedPage > pages ? 1 : wantedPage; // past the end, start over
  const members = found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const photos = usePhotos(members.map((m: MemberRow) => m.profile_url));
  const filtered = Boolean(q || status || gender);

  return (
    <>
      <PageHeader title="Members" description={!ready ? "\u00a0" : filtered ? `${plural(total, "match", "matches")}` : plural(total, "member")}>
        <ButtonLink href="/members/new" off={is_expired} className="max-md:hidden">Add member</ButtonLink>
      </PageHeader>

      <div className="mb-6 space-y-3">
        <MemberSearch />
        <div className="flex flex-col gap-x-8 gap-y-2 lg:flex-row lg:justify-between">
          <FilterTabs
            label="Filter by status"
            tabs={["", ...STATUSES].map((s) => ({ label: s ? statusLabel(s) : "All members", href: href({ status: s }), current: s === status }))}
          />
          <FilterTabs
            label="Filter by gender"
            tabs={[["", "Everyone"], ...GENDERS].map(([g, label]) => ({ label, href: href({ gender: g }), current: g === gender }))}
          />
        </div>
        {!status && <p className="text-sm text-muted">All members doesn&apos;t include people who left the gym.</p>}
      </div>

      {!ready ? <Waiting on={[gym, list]} size="part" /> : members.length === 0 ? (
        filtered ? (
          <EmptyState title="No members match" action={<ButtonLink shallow href="/members" variant="secondary">Clear search and filters</ButtonLink>}>
            {q && status !== "Inactive" ? "People who left are only listed under Left gym." : "Try different filters."}
          </EmptyState>
        ) : (
          <EmptyState title="No members yet" action={<ButtonLink href="/members/new" off={is_expired}>Add member</ButtonLink>}>
            Add your first member to track their plan and payments.
          </EmptyState>
        )
      ) : (
        <>
          <ul className="space-y-2 md:hidden">
            {members.map((m) => (
              <li key={m.member_id} className="relative flex items-center gap-x-4 gap-y-2 rounded-card max-[23rem]:flex-wrap border border-line bg-panel p-4">
                <Avatar name={m.name} src={photos.get(m.profile_url ?? "")} size={44} />
                <div className="min-w-0 grow">
                  <MemberLink id={m.member_id} className="font-bold break-words text-ink after:absolute after:inset-0">{m.name}</MemberLink>
                  <p className="text-sm text-muted">{m.plan_name ?? m.phone}</p>
                  {m.pending_amount > 0 && <p className="num text-sm font-bold text-warn">{formatMoney(m.pending_amount)} due</p>}
                </div>
                <Badge tone={rowTone(m.membership_status, m.days_remaining)}>{rowLabel(m.membership_status, m.days_remaining)}</Badge>
              </li>
            ))}
          </ul>

          <div className="overflow-hidden rounded-card border border-line bg-panel max-md:hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Name</th>
                <th scope="col" className="px-4 py-3 max-lg:hidden">Phone</th>
                <th scope="col" className="px-4 py-3">Plan</th>
                <th scope="col" className="px-4 py-3 max-lg:hidden">Ends</th>
                <th scope="col" className="px-4 py-3 text-right">Due</th>
                <th scope="col" className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {members.map((m) => (
                <MemberTableRow key={m.member_id} id={m.member_id} className="cursor-pointer transition-colors hover:bg-raised">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={m.name} src={photos.get(m.profile_url ?? "")} />
                      <MemberLink id={m.member_id} className="font-bold break-words text-ink">{m.name}</MemberLink>
                    </div>
                  </td>
                  <td className="num px-4 py-3 max-lg:hidden">{m.phone}</td>
                  <td className="px-4 py-3">{m.plan_name ?? "None"}</td>
                  <td className="num px-4 py-3 whitespace-nowrap max-lg:hidden">{m.expiry_date ? formatDate(m.expiry_date) : ""}</td>
                  <td className={`num px-4 py-3 text-right ${m.pending_amount > 0 ? "font-bold text-warn" : "text-muted"}`}>{formatMoney(m.pending_amount)}</td>
                  <td className="px-4 py-3">
                    <Badge tone={rowTone(m.membership_status, m.days_remaining)}>{rowLabel(m.membership_status, m.days_remaining)}</Badge>
                  </td>
                </MemberTableRow>
              ))}
            </tbody>
          </table>
          </div>

          {pages > 1 && (
            <nav aria-label="Pages" className="mt-6 flex items-center justify-between gap-4">
              {page > 1 ? <ButtonLink shallow href={href({ page: page - 1 })} variant="secondary" small>Previous</ButtonLink> : <span />}
              <span className="num text-sm">Page {page} of {pages}</span>
              {page < pages ? <ButtonLink shallow href={href({ page: page + 1 })} variant="secondary" small>Next</ButtonLink> : <span />}
            </nav>
          )}
        </>
      )}
    </>
  );
}

const rowLabel = (status: string, days: number | null) => (status === "Inactive" ? statusLabel(status) : daysLeftLabel(days));
const rowTone = (status: string, days: number | null) =>
  status === "Active" && days !== null ? daysTone(days) : statusTone(status);
