import { expect, test } from "vitest";
import { filterMembers } from "./member-filter";
import type { MemberRow } from "./types";

const member = (name: string, phone: string, gender: string | null, membership_status: string) => ({ name, phone, gender, membership_status }) as MemberRow;
const all = [member("Priya Patel", "9000000002", "Female", "Active"), member("Rahul 50%", "9000000001", "Male", "Expired"), member("Sam", "9111111111", null, "Active")];
const names = (q: string, status = "", gender = "") => filterMembers(all, { q, status, gender }).map((m) => m.name);

test("filters members the way the database does", () => {
  expect(names("")).toHaveLength(3);
  expect(names(" PRI ")).toEqual(["Priya Patel"]);
  expect(names("0000001")).toEqual(["Rahul 50%"]);
  expect(names("%")).toEqual(["Rahul 50%"]);
  expect(names("", "Active")).toEqual(["Priya Patel", "Sam"]);
  expect(names("", "Active", "Female")).toEqual(["Priya Patel"]);
});
