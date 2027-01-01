const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const day = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const month = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });

export const formatMoney = (value: number | null | undefined) => rupees.format(value ?? 0);

/** Formats a "YYYY-MM-DD" date or a timestamp without shifting it to another day. */
export const formatDate = (value: string | null | undefined) =>
  value ? day.format(new Date(value.slice(0, 10))) : "Not set";

const clock = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
/** When something happened, by the clock in India: "Today, 4:30 pm" or "28 Dec 2026, 4:30 pm". */
export function formatTime(value: string) {
  const date = new Date(Date.parse(value) + 5.5 * 3_600_000).toISOString().slice(0, 10), today = todayInIndia();
  return `${date === today ? "Today" : date === addDays(today, -1) ? "Yesterday" : formatDate(date)}, ${clock.format(new Date(value))}`;
}

/** "2026-12" to "Dec". */
export const formatMonth = (value: string) => month.format(new Date(`${value}-01`));

/** Adds months to a "YYYY-MM-DD" date the way the database does: 31 Jan plus 1 month is the last day of Feb. */
export function addMonths(date: string, months: number) {
  const [year, monthNumber, dayOfMonth] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, monthNumber - 1 + months, Math.min(dayOfMonth, lastDay))).toISOString().slice(0, 10);
}

/** Whole months from the start to the end of a plan. The opposite of addMonths. */
export function monthsBetween(start: string, end: string) {
  const [from, to] = [start, end].map((date) => date.split("-").map(Number));
  return (to[0] - from[0]) * 12 + to[1] - from[1];
}

/** Adds days to a "YYYY-MM-DD" date. */
export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

/** Today's date in India, where every gym is. */
export const todayInIndia = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count.toLocaleString("en-IN")} ${count === 1 ? one : many}`;

/** The words shown for a member's status. The database and the addresses keep the original names. */
export const statusLabel = (status: string) =>
  ({ Expired: "Overdue", Inactive: "Left gym" } as Record<string, string>)[status] ?? status;

export function daysLeftLabel(days: number | null | undefined) {
  if (days == null) return "No plan";
  if (days < 0) return `${plural(-days, "day")} overdue`;
  if (days === 0) return "Ends today";
  return `${plural(days, "day")} left`;
}

export const initial = (name: string) => name.trim().charAt(0).toUpperCase() || "?";
