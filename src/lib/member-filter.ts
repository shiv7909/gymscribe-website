import type { MemberRow } from "@/lib/types";

/** The same search the database does: part of the name, in any case, or part of the phone number. */
export function filterMembers(members: MemberRow[], { q, status, gender }: { q: string; status: string; gender: string }) {
  const words = q.trim().toLowerCase();
  return members.filter(
    (m) =>
      (!status || m.membership_status === status) &&
      (!gender || m.gender?.toLowerCase() === gender.toLowerCase()) &&
      (!words || m.name.toLowerCase().includes(words) || m.phone.includes(words)),
  );
}
