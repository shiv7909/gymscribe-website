import { expect, test } from "vitest";
import { allSessions, endOf, formatTime, isRunning, mondayOf, READY, readWeek, REST, sessionOn, sessions, tally, weekNumber, type TrainingPlan } from "./training";

const chest = { title: "Chest", moves: [{ name: "Bench press", amount: "4 × 10" }] };
// 2027-01-07 is a Thursday.
const plan = {
  start_date: "2027-01-07", weeks: 3, end_date: "2027-01-24", stopped_at: null, member: { name: "Ravi", status: "Active" },
  week: [chest, REST, chest, chest, chest, REST, REST], changes: { 2: [REST, chest, REST, REST, REST, REST, REST] },
  marks: { "2027-01-07": true, "2027-01-08": false },
} as unknown as TrainingPlan;

test("weeks run from Monday to Sunday, and the first can be short", () => {
  expect([mondayOf("2027-01-04"), mondayOf("2027-01-10")]).toEqual(["2027-01-04", "2027-01-04"]);
  expect(endOf(plan.start_date, plan.weeks)).toBe(plan.end_date);
  expect(["2026-12-01", "2027-01-10", "2027-01-11", "2027-01-24", "2027-06-01"].map((d) => weekNumber(plan, d))).toEqual([1, 1, 2, 3, 3]);
  expect(sessions(plan, 1, "2027-01-08").map((s) => s.state)).toEqual(["rest", "rest", "rest", "done", "missed", "rest", "rest"]);
});

test("a changed week replaces the usual one", () => {
  expect(sessions(plan, 2, "2027-01-12").map((s) => s.state)).toEqual(["rest", "open", "rest", "rest", "rest", "rest", "rest"]);
  expect(sessionOn(plan, "2027-01-12", "2027-01-12")?.title).toBe("Chest");
  for (const date of ["2027-01-04", "2027-01-11", "2027-01-25"]) expect(sessionOn(plan, date, date)).toBeUndefined();
  expect(tally(allSessions(plan, "2027-01-12"))).toEqual({ done: 1, missed: 1, open: 1, total: 7 });
});

test("a plan runs until its last Sunday, unless it was stopped or the member left", () => {
  expect(isRunning(plan, "2027-01-24")).toBe(true);
  expect(isRunning(plan, "2027-01-25")).toBe(false);
  expect(isRunning({ ...plan, stopped_at: "2027-01-10T00:00:00Z" }, "2027-01-12")).toBe(false);
  expect(isRunning({ ...plan, member: { name: "Ravi", status: "Inactive" } }, "2027-01-12")).toBe(false);
});

test("what was typed is tidied, and anything else is refused", () => {
  const typed = [{ title: " ", moves: [{ name: " Squat ", amount: "4x10" }, { name: " ", amount: "3" }] }, ...Array(6).fill(REST)];
  expect(readWeek(JSON.stringify(typed))?.[0]).toEqual({ title: "Workout", moves: [{ name: "Squat", amount: "4 × 10" }] });
  for (const bad of ["", "{}", "[]", JSON.stringify(Array(7).fill({ title: 1, moves: [] })), JSON.stringify(Array(7).fill({ title: "A", moves: [{}] }))]) expect(readWeek(bad)).toBeNull();
  for (const ready of READY) expect(readWeek(JSON.stringify(ready.week))).toEqual(ready.week);
  expect(["06:30:00", "00:05", "12:00", "18:45", null].map(formatTime)).toEqual(["6:30 am", "12:05 am", "12:00 pm", "6:45 pm", ""]);
});
