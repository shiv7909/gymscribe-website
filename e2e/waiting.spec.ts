import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

/** What someone at a gym sees on a phone while something is slow: these all went wrong once. */
test.use({ viewport: { width: 375, height: 700 }, hasTouch: true });

const slow = (page: Page, url: string, ms: number) =>
  page.route(url, async (route) => {
    await new Promise((done) => setTimeout(done, ms));
    await route.continue();
  });
const tabs = (page: Page) => page.getByRole("navigation", { name: "Main" });
const main = (page: Page) => page.getByRole("main");

async function askForCode(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(`owner-${randomUUID()}@example.com`);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
}
async function signIn(page: Page) {
  await askForCode(page);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(main(page).getByText("Ending in the next 7 days")).toBeVisible();
}

test("signing in checks the code once, and says it is working until the gym opens", async ({ page }) => {
  let checks = 0;
  page.on("request", (r) => { if (r.url().includes("/auth/v1/verify") && r.method() === "POST") checks++; });
  await slow(page, "**/auth/v1/verify*", 400);
  await slow(page, "**/dashboard*", 600);
  await askForCode(page);
  await page.getByRole("button", { name: "Sign in" }).dblclick();
  await expect(page.getByRole("button", { name: "Verifying…" })).toBeDisabled();
  await expect(page.getByLabel("6-digit code")).toBeDisabled();
  await expect(page.getByRole("button", { name: "Opening your gym…" })).toBeDisabled();
  await page.waitForURL("**/dashboard");
  expect(checks).toBe(1);
});

test("a lost answer is not called a wrong code", async ({ page }) => {
  await page.route("**/auth/v1/verify*", (route) => route.abort());
  await askForCode(page);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Check your connection")).toBeVisible();
  await expect(page.getByText("That code is wrong")).toHaveCount(0);
});

test("Add member always opens the empty form, from every page", async ({ page }) => {
  await signIn(page);
  await main(page).getByRole("link", { name: "Rahul Sharma", exact: true }).click();
  await expect(page.getByText("Member since")).toBeVisible();
  for (const from of ["", "Members", "Renewals", "Reports", "Home"]) {
    if (from) await tabs(page).getByRole("link", { name: from }).click();
    await tabs(page).getByRole("link", { name: "Add member" }).click();
    await expect(page).toHaveURL(/\/members\/new$/);
    await expect(page.getByRole("heading", { level: 1, name: "Add member" })).toBeVisible();
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue("");
  }
});

test("a new member is saved only after the review, and only once", async ({ page }) => {
  let saves = 0;
  page.on("request", (r) => { if (r.method() === "POST" && r.url().includes("/members/new")) saves++; });
  await signIn(page);
  await tabs(page).getByRole("link", { name: "Add member" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Asha Rao");
  await page.getByLabel("Name", { exact: true }).press("Enter");
  await expect(page.getByLabel("Phone")).toBeFocused();
  await page.getByLabel("Phone").fill("9777700000");
  await page.getByRole("button", { name: "Paid in full" }).click();
  await page.getByLabel("Paid now").press("Enter"); // this used to save
  await expect(page.getByLabel("Start date")).toBeFocused();
  await page.getByLabel("Address").fill("12 MG Road");
  await page.getByRole("button", { name: "Review" }).click();
  for (const text of ["Asha Rao", "9777700000", "12 MG Road", "1 Month"]) await expect(main(page).getByText(text, { exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel("Address")).toHaveValue("12 MG Road");
  await page.getByRole("button", { name: "Review" }).click();
  await page.getByRole("button", { name: "Edit" }).click();
  await expect(page.getByLabel("Paid now")).toHaveValue("1200");
  expect(saves).toBe(0);
  await page.getByRole("button", { name: "Review" }).click();
  await page.getByRole("button", { name: "Confirm and save" }).dblclick();
  await expect(page.getByRole("heading", { level: 1, name: "Asha Rao" })).toBeVisible();
  expect(saves).toBe(1);
  await tabs(page).getByRole("link", { name: "Members" }).click();
  await expect(main(page).getByRole("link", { name: "Asha Rao" })).toBeVisible();
});

test("tabs switch without asking for anything, and the last tap wins", async ({ page }) => {
  await signIn(page);
  await tabs(page).getByRole("link", { name: "Renewals" }).click();
  await expect(main(page).getByRole("link", { name: "Rahul Sharma", exact: true })).toBeVisible();
  await page.waitForLoadState("networkidle"); // the other lists are being read ahead
  await page.route("**/rest/v1/**", (route) => route.abort());
  for (const name of ["Today", "Overdue", "Tomorrow"]) await main(page).getByRole("navigation").getByRole("link", { name }).click();
  await expect(main(page).locator("[aria-current]")).toContainText("Tomorrow");
  await expect(main(page).getByRole("link", { name: "Priya Patel", exact: true })).toBeVisible();
  await expect(main(page).getByRole("link", { name: "Rahul Sharma", exact: true })).toHaveCount(0);
});

test("rows of filters slide sideways on a phone without a scroll bar", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(page);
  for (const [path, label, last] of [["/members", "Filter by status", "Left gym"], ["/members", "Filter by gender", "Other"], ["/renewals", "Choose a list", ""]]) {
    await page.goto(path);
    const row = main(page).getByRole("navigation", { name: label });
    await expect(row).toBeVisible();
    expect(await row.evaluate((e) => getComputedStyle(e).scrollbarWidth)).toBe("none");
    const end = last ? row.getByRole("link", { name: last }) : row.getByRole("link").last();
    if (last !== "Other") await expect(row).toHaveAttribute("data-more");
    await end.click();
    await expect(end).toHaveAttribute("aria-current", "page");
    await expect(row).not.toHaveAttribute("data-more");
    await expect(end).toBeInViewport({ ratio: 1 });
  }
});

test("a slow list says it is loading, and a failed one can be tried again", async ({ page }) => {
  await slow(page, "**/rpc/get_dashboard_summary", 1000);
  await askForCode(page);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(main(page).getByRole("status").locator("svg.gym-loader")).toBeVisible();
  await expect(main(page).getByText("Ending in the next 7 days")).toBeVisible();

  await page.route("**/rpc/get_member_details", (route) => route.abort());
  await main(page).getByRole("link", { name: "Priya Patel", exact: true }).click();
  await expect(page.getByText("This didn't load")).toBeVisible();
  await page.unroute("**/rpc/get_member_details");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Member since")).toBeVisible();
});

test("Create plan: a slip of the finger loses nothing, and the new plan appears", async ({ page }) => {
  await signIn(page);
  await page.goto("/plans");
  await main(page).getByRole("link", { name: "Create plan" }).click();
  const dialog = page.getByRole("dialog");
  await page.getByLabel("Plan name").fill("Weekend");
  await page.mouse.click(180, 10);
  await expect(dialog).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(dialog.getByRole("heading", { name: "Discard what you entered?" })).toBeVisible();
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByLabel("Plan name")).toHaveValue("Weekend");
  await page.getByLabel("Price").fill("700");
  await page.getByLabel("Length in months").fill("1");
  await slow(page, "**/plans*", 500);
  await dialog.getByRole("button", { name: "Create plan" }).click();
  await expect(dialog.getByRole("button", { name: "Creating…" })).toBeDisabled();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("heading", { name: "Weekend" })).toBeVisible();
  await expect(page.getByText("Plan created")).toBeVisible();

  await main(page).getByRole("link", { name: "Create plan" }).click();
  await dialog.getByRole("button", { name: "Cancel" }).click(); // nothing typed, so nothing to ask
  await expect(dialog).toBeHidden();
});

test("signing out leaves nothing of the last gym behind", async ({ page }) => {
  await signIn(page);
  await main(page).getByRole("link", { name: "Rahul Sharma", exact: true }).waitFor();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");
  await page.getByLabel("Email").fill(`new-${randomUUID()}@example.com`);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/onboarding");
});

test("the lifter stands still for people who ask for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await slow(page, "**/rpc/get_dashboard_summary", 1500);
  await askForCode(page);
  await page.getByRole("button", { name: "Sign in" }).click();
  const lifter = main(page).locator("svg.gym-loader");
  await expect(lifter).toBeVisible();
  expect(await lifter.evaluate((svg) => svg.getAnimations({ subtree: true }).length)).toBe(0);
});
