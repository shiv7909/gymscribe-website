// "Open now, till 10 pm", worked out from the timings an owner typed. Anything it can't read for sure gives nothing.
const RANGE = /^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\s*(?:to|till|-|–|—)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)$/i;
const minutes = (hour, minute, half) => (+hour > 12 || +hour < 1 || +(minute ?? 0) > 59 ? NaN : ((+hour % 12) + (/pm/i.test(half) ? 12 : 0)) * 60 + +(minute ?? 0));
const clock = (at) => `${Math.floor(at / 60) % 12 || 12}${at % 60 ? `:${String(at % 60).padStart(2, "0")}` : ""} ${at % 1440 < 720 ? "am" : "pm"}`;

/** @param {string} hours Monday to Saturday @param {string} sunday @param {Date} now @returns {{ open: boolean, text: string } | null} */
export function openNow(hours, sunday, now = new Date()) {
  // The gym's clock, wherever the visitor is
  const india = new Date(now.getTime() + 330 * 60000), at = india.getUTCHours() * 60 + india.getUTCMinutes(), today = (india.getUTCDay() === 0 ? sunday : hours).trim();
  if (/^closed$/i.test(today)) return { open: false, text: "Closed today" };
  if (/^(open )?24 (hours|hrs)$/i.test(today)) return { open: true, text: "Open 24 hours" };
  const parts = today.split(/\s*(?:[\n,&]|\band\b)\s*/i).filter(Boolean).map((part) => { const m = RANGE.exec(part); return m && [minutes(m[1], m[2], m[3]), minutes(m[4], m[5], m[6]) || 1440]; });
  if (!parts.length || parts.some((p) => !p || !(p[0] < p[1]))) return null;
  parts.sort((a, b) => a[0] - b[0]);
  const here = parts.find(([from, to]) => at >= from && at < to), next = parts.find(([from]) => from > at);
  return here ? { open: true, text: `Open now, till ${clock(here[1])}` } : { open: false, text: next ? `Closed now, opens at ${clock(next[0])}` : "Closed now" };
}
