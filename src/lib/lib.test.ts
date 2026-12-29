import { describe, expect, it } from "vitest";
import { friendlyError } from "./errors";
import { suggestedAmount } from "./extra-days";
import { addDays, addMonths, daysLeftLabel, formatDate, formatMoney, monthsBetween } from "./format";
import { countBy, lastMonths, moneySummary, renewalAdvice, sumByMonth, topNames } from "./insights";
import { safeNext } from "./safe-next";
import { isOwnFile, storageRef } from "./storage";
import { whatsappLink } from "./whatsapp";

const base = "https://x.supabase.co";
const file = (path: string) => `${base}/storage/v1/object/public/${path}`;

describe("safeNext", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/members?q=a")).toBe("/members?q=a");
  });
  it.each(["https://evil.test", "//evil.test", "/\\evil.test", "javascript:alert(1)", undefined, ["/a"]])(
    "refuses %s",
    (value) => expect(safeNext(value)).toBe("/dashboard"),
  );
});

describe("plan dates", () => {
  it.each([
    ["2026-12-15", 1, "2027-01-15"],
    ["2027-01-31", 1, "2027-02-28"],
    ["2028-01-31", 1, "2028-02-29"],
    ["2026-08-31", 6, "2027-02-28"],
    ["2026-12-22", 12, "2027-12-22"],
  ])("%s plus %i months is %s", (from, months, to) => {
    expect(addMonths(from, months)).toBe(to);
    expect(monthsBetween(from, to)).toBe(months);
  });
  it("adds days across a year", () => expect(addDays("2026-12-28", 7)).toBe("2027-01-04"));
});

describe("extra days", () => {
  it.each([
    [2000, "2026-12-10", "2027-01-10", 20, 1333],
    [2000, "2027-01-28", "2027-02-28", 15, 1000], // a short or long month costs the same per day
    [9600, "2026-01-10", "2027-01-10", 12, 320],
    [0, "2026-12-10", "2027-01-10", 20, 0],
  ])("₹%i from %s to %s, %i days: ₹%i", (price, start, end, days, expected) =>
    expect(suggestedAmount({ price, start, end }, days)).toBe(expected));
});

describe("storage links", () => {
  it("reads the bucket and path", () => {
    expect(storageRef(file("members/gym1/a%20b.jpg"), base)).toEqual({ bucket: "members", path: "gym1/a b.jpg" });
    expect(storageRef("https://other.test/a.jpg", base)).toBeNull();
    expect(storageRef(null, base)).toBeNull();
  });
  it("only accepts files in the gym's own folder", () => {
    expect(isOwnFile(file("members/gym1/a.jpg"), base, "members", "gym1")).toBe(true);
    expect(isOwnFile(file("members/gym2/a.jpg"), base, "members", "gym1")).toBe(false);
    expect(isOwnFile(file("members/gym1/..%2Fgym2/a.jpg"), base, "members", "gym1")).toBe(false);
    expect(isOwnFile(file("gym_branding/gym1/a.jpg"), base, "members", "gym1")).toBe(false);
  });
});

describe("formatting", () => {
  it("uses rupees and Indian grouping", () => expect(formatMoney(125000)).toBe("₹1,25,000"));
  it("does not shift dates", () => expect(formatDate("2026-12-01")).toBe("01 Dec 2026"));
  it("describes days left", () => {
    expect([null, -1, 0, 1, 5].map(daysLeftLabel)).toEqual(["No plan", "1 day overdue", "Ends today", "1 day left", "5 days left"]);
  });
});

describe("reports", () => {
  const revenue = [["2026-10", 9200], ["2026-11", 0], ["2026-12", 10801]].map(([month, collected]) => ({ month: String(month), collected: Number(collected) }));
  it("compares each period with the one before", () => {
    expect(moneySummary(revenue, "month")).toEqual({ total: 10801, months: ["2026-12"], compare: 0 });
    expect(moneySummary(revenue, "last")).toEqual({ total: 0, months: ["2026-11"], compare: 9200 });
    expect(moneySummary(revenue, "six")).toMatchObject({ total: 20001, best: { month: "2026-12" } });
    expect(moneySummary(revenue.map((m) => ({ ...m, collected: 0 })), "six").best).toBeUndefined();
  });
  it("only warns when there is something to do", () => {
    expect(renewalAdvice(3, 33).tone).toBe("bad");
    expect(renewalAdvice(20, 1).text).toContain("1 member hasn't renewed");
    expect(renewalAdvice(20, 0).tone).toBe("good");
  });
  it("names every plan that shares first place", () => {
    expect(topNames([{ name: "A", count: 3 }, { name: "B", count: 3 }, { name: "C", count: 1 }])).toEqual(["A", "B"]);
    expect(topNames([])).toEqual([]);
  });
});

describe("insights", () => {
  it("lists months across a new year, oldest first", () => {
    expect(lastMonths(3, new Date("2027-01-31T12:00:00Z"))).toEqual(["2026-11", "2026-12", "2027-01"]);
  });
  it("adds payments into their month and skips others", () => {
    const rows = [
      { amount_paid: 100, payment_date: "2026-12-01" },
      { amount_paid: 50, payment_date: "2026-12-31" },
      { amount_paid: 999, payment_date: "2026-10-31" },
    ];
    expect(sumByMonth(rows, ["2026-11", "2026-12"])).toEqual([
      { month: "2026-11", collected: 0 },
      { month: "2026-12", collected: 150 },
    ]);
  });
  it("counts groups, largest first", () => {
    expect(countBy(["a", "b", "b"], (x) => x)).toEqual([{ name: "b", count: 2 }, { name: "a", count: 1 }]);
  });
});

describe("WhatsApp", () => {
  it("adds the India code once", () => {
    expect(whatsappLink("9000000001", "Hi & bye")).toBe("https://wa.me/919000000001?text=Hi%20%26%20bye");
    expect(whatsappLink("+91 90000 00001", "x")).toContain("/919000000001?");
    expect(whatsappLink("123", "x")).toBeNull();
  });
  it("opens an empty chat without a message", () => {
    expect(whatsappLink("9000000001")).toBe("https://wa.me/919000000001");
  });
});

describe("friendlyError", () => {
  it("translates database codes and hides unknown text", () => {
    expect(friendlyError({ message: "INVALID_PAYMENT_DATE: no" })).toContain("future");
    expect(friendlyError({ message: "SUBSCRIPTION_EXPIRED" })).toContain("plan has ended");
    expect(friendlyError({ message: "PAYMENT_EXCEEDS_BALANCE" })).toContain("balance due");
    expect(friendlyError({ message: "relation xyz is broken" })).not.toContain("xyz");
  });
});
