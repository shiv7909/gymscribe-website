import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { addDays, addMonths, formatDate } from "../src/lib/format";

/** Each test signs in as someone new, so tests don't change each other's data. */
async function signIn(page: Page, kind = "owner") {
  await page.goto("/login");
  await page.getByLabel("Email").fill(`${kind}-${randomUUID()}@example.com`);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(kind === "new" ? "**/onboarding" : "**/dashboard");
}
const main = (page: Page) => page.getByRole("main");
/** Adding a member shows everything once more before it is saved. */
const reviewAndSave = async (page: Page) => {
  await page.getByRole("button", { name: "Review" }).click();
  await page.getByRole("button", { name: "Confirm and save" }).click();
};
/** The 3D barbell takes seconds a picture without a graphics card. screens.spec.ts opens the page with it. */
const without3D = (page: Page) => page.route("**/assets/scene.js", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
const openMember = async (page: Page, name: string) => {
  await page.goto(`/members?q=${encodeURIComponent(name)}`);
  await main(page).getByRole("table").getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
};

test("public website: home page leads to sign in, prices and signing up", async ({ page }) => {
  await without3D(page);
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/");
  await expect(page.locator("#prices")).toContainText("₹1,199");
  // A moving picture waits until someone scrolls to it, and then ends on "Paid"
  const paid = page.locator(".pay .line .now");
  await expect(paid).toHaveCSS("opacity", "0");
  await page.locator(".pay").scrollIntoViewIfNeeded();
  await expect(paid).toHaveCSS("opacity", "1");
  // The six messages go by themselves, and any of them can be chosen
  const messages = page.locator("#messages");
  await messages.getByRole("button", { name: /Money left/ }).click();
  await expect(messages.getByRole("button", { name: /Money left/ })).toHaveAttribute("aria-pressed", "true");
  await expect(messages.locator(".chat .bubble:not(.later)")).toHaveCount(3);
  await messages.getByRole("button", { name: /Not renewed/ }).click();
  await expect(messages.getByText("Your plan is over. Please renew.")).toBeVisible();
  await messages.getByText("Read the full messages").click();
  await expect(messages.getByText(/expired 2 days ago/)).toBeVisible();
  await expect(page.locator("body")).not.toContainText("40 days");

  await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to your gym" })).toBeVisible();
  await page.getByRole("link", { name: "GymScribe" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Premium gym management");
  expect(errors).toEqual([]);
});

test("home page: an owner sees a website with their own gym's name", async ({ page }) => {
  await without3D(page);
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto("/");
  await page.getByRole("link", { name: "New Get your gym its own website" }).click();
  await expect(page.getByRole("heading", { name: "Get a website like this for your gym" })).toBeInViewport();
  await expect(page.locator("#website")).toContainText("₹4,999 once with any paid GymScribe plan");
  await page.getByLabel("See it with your gym’s name").fill("Shakti <b> Gym");
  await page.getByRole("button", { name: "Show my website" }).click();
  await expect(page).toHaveURL(/\/build-your-website\/plate\?gym=/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Shakti <b> Gym", { timeout: 20_000 }); // set by the page's 3D file, which is large
  await page.goto("/");
  for (const width of [320, 768, 900, 960, 1024, 1280]) {
    await page.setViewportSize({ width, height: 760 });
    const bar = (await page.locator(".top .wrap").boundingBox())!, button = (await page.getByRole("banner").getByRole("link", { name: "Start free" }).boundingBox())!;
    expect(button.x + button.width, `Start free fits in the bar at ${width}`).toBeLessThanOrEqual(bar.x + bar.width);
  }
});

test("home page: people who ask for less motion see every picture finished", async ({ page }) => {
  await without3D(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#messages .chat .bubble.later")).toHaveCount(0);
  await expect(page.locator("[data-play].set")).toHaveCount(0);
  await expect(page.locator(".pay .now").first()).toHaveCSS("opacity", "1");
});

test("a tap on Send code before the page works loses nothing", async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  for (const path of ["/start", "/login"]) {
    await page.goto(path);
    await page.getByLabel("Email").fill("asha@example.com");
    await expect(page.getByRole("button", { name: "Send code" })).toBeDisabled();
    await page.getByLabel("Email").press("Enter");
    await expect(page.getByLabel("Email")).toHaveValue("asha@example.com");
    expect(page.url()).not.toContain("asha");
  }
});

test("Start free: a new gym signs up with only an email, and is in", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto("/");
  for (const link of await page.getByRole("link", { name: /^Start free/ }).all()) await expect(link).toHaveAttribute("href", "/start");
  await page.getByRole("link", { name: "Start free with your email" }).click();
  await expect(page.getByRole("heading", { name: "Start your free 30 days" })).toBeVisible();
  await page.getByLabel("Email").fill(`new-${randomUUID()}@example.com`);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Gym name").fill("Fresh Gym");
  await page.getByLabel("Your name").fill("Asha");
  await page.getByLabel("Mobile number").fill("9000000001");
  await page.getByRole("button", { name: "Get started" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Fresh Gym" })).toBeVisible();
  // Someone who is already in doesn't sign up again
  await page.goto("/start");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("public website: legal pages, old links and the marketer page", async ({ page }) => {
  for (const [path, title] of [["privacy-policy", /Privacy policy/i], ["terms-and-conditions", /Terms/i]] as const) {
    for (const address of [`/${path}`, `/${path}/`, `/${path}.html`]) {
      await page.goto(address);
      await expect(page).toHaveURL(`/${path}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    }
  }
  let asked = false;
  await page.route("https://jmreuppppukydnajtulx.supabase.co/**", (route) => {
    asked = true;
    return route.fulfill({ status: 400, headers: { "access-control-allow-origin": "*" }, json: { msg: "Wrong password" } });
  });
  await page.goto("/marketer-dashboard.html");
  await page.locator("#l-email").fill("someone@example.com");
  await page.locator("#l-pass").fill("not-a-real-one");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("#l-err")).not.toBeEmpty();
  expect(asked).toBe(true);
  expect((await page.goto("/no-such-page"))?.status()).toBe(404);
});

test("only the Razorpay test email signs in with a password", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("Razorpay-Test@gymscribe.in");
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That password is wrong")).toBeVisible();

  await page.getByRole("button", { name: "Change email" }).click();
  await page.getByLabel("Email").fill("someone@example.com");
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByLabel("6-digit code")).toBeVisible();
  await expect(page.getByLabel("Password")).toHaveCount(0);

  await page.getByRole("button", { name: "Change email" }).click();
  await page.getByLabel("Email").fill("razorpay-test@gymscribe.in");
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("Password").fill("fake-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");
});

test("signed-out visitors are sent to sign in, then back", async ({ page }) => {
  await page.goto("/members?status=Expired");
  await expect(page).toHaveURL(/\/login\?next=%2Fmembers%3Fstatus%3DExpired/);
  await page.getByLabel("Email").fill(`owner-${randomUUID()}@example.com`);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That code is wrong or has expired")).toBeVisible();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/members\?status=Expired/);
});

test("a new owner sets up a gym, creates a plan and adds a member", async ({ page }) => {
  await signIn(page, "new");
  await page.getByLabel("Gym name").fill("Test Gym");
  await page.getByLabel("Your name").fill("Asha");
  await page.getByLabel("Mobile number").fill("90000 11111");
  await page.getByRole("button", { name: "Get started" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Test Gym" })).toBeVisible();

  await page.goto("/members/new");
  await page.getByRole("link", { name: "Create plan" }).click();
  await page.getByLabel("Plan name").fill("Monthly");
  await page.getByLabel("Price").fill("1000");
  await page.getByLabel("Length in months").fill("1");
  await page.getByRole("dialog").getByRole("button", { name: "Create plan" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Monthly" })).toBeVisible();
});

test("adding a member: photo, totals, a mistake, then success", async ({ page }) => {
  await signIn(page);
  await page.goto("/members/new");
  await page.getByLabel("Name", { exact: true }).fill("New Person");
  await page.getByLabel("Phone").fill("9000000001"); // already used
  await page.getByLabel("Change photo").or(page.getByLabel("Add photo")).setInputFiles("public/icon-512.png");
  await page.getByLabel("Discount").fill("200");
  await page.getByLabel("Paid now").fill("500");
  await expect(main(page).getByText("Total ₹1,000, still due ₹500")).toBeVisible();
  await reviewAndSave(page);
  await expect(page.getByText("Another member already uses this phone number.")).toBeVisible();
  await page.getByRole("button", { name: "Edit" }).click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("New Person");

  await page.getByLabel("Phone").fill("+91 98888 77777");
  await reviewAndSave(page);
  await expect(page.getByRole("heading", { level: 1, name: "New Person" })).toBeVisible();
  await expect(page.getByText("₹500 still to collect")).toBeVisible();
  const photo = main(page).locator("img").first();
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(512);

  await page.getByRole("link", { name: "View full photo" }).click();
  const full = page.getByRole("dialog").getByRole("img", { name: "Photo of New Person" });
  await expect(full).toBeVisible();
  expect((await full.boundingBox())!.width).toBeGreaterThan(300);
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("collecting a balance, then the receipt", async ({ page }) => {
  await signIn(page);
  await openMember(page, "Sneha Iyer"); // owes 800
  await page.getByRole("link", { name: "Record payment" }).click();
  await expect(page).toHaveURL(/dialog=pay/);
  await page.getByLabel("Amount").fill("300");
  await page.getByRole("dialog").getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("₹500 still to collect")).toBeVisible();
  await expect(page.getByText("Payment of ₹300 recorded")).toBeVisible();

  await page.getByRole("link", { name: "Receipt" }).first().click();
  await expect(page.getByRole("article")).toContainText("Iron Temple Fitness");
  await expect(page.getByRole("article")).toContainText("₹300");
  await expect(page.getByRole("link", { name: /Send on WhatsApp/ })).toHaveAttribute("href", /wa\.me\/91\d{10}\?text=/);
});

test("overdue member: mark as left, then make active again", async ({ page }) => {
  await signIn(page);
  await openMember(page, "Vikram Singh");
  await expect(page.getByText("4 days overdue")).toBeVisible();
  await expect(page.getByRole("link", { name: /WhatsApp chat with Vikram/ })).toHaveAttribute("href", /^https:\/\/wa\.me\/91\d{10}$/);
  await page.getByRole("link", { name: "Mark as left" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Mark as left" }).click();
  await expect(page.getByText("No running plan")).toBeVisible();
  await expect(page.getByLabel("Membership", { exact: true }).getByText("Left gym", { exact: true })).toBeVisible();
  await page.goto("/members");
  await expect(page.getByRole("navigation", { name: "Filter by status" }).getByRole("link")).toHaveText(["All members", "Active", "Overdue", "Left gym"]);
  await page.getByRole("link", { name: "Left gym" }).click();
  await expect(page).toHaveURL(/status=Inactive/);
  await expect(main(page).getByRole("table").getByRole("link", { name: "Vikram Singh" })).toBeVisible();

  await openMember2(page);
  await page.getByRole("button", { name: "Paid in full" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Make active" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByLabel("Membership", { exact: true }).getByText("Active", { exact: true })).toBeVisible();
});
async function openMember2(page: Page) {
  await main(page).getByRole("table").getByRole("link", { name: "Vikram Singh" }).click();
  await page.getByRole("link", { name: "Make active" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

test("renewing asks for the balance first", async ({ page }) => {
  await signIn(page);
  await openMember(page, "Sneha Iyer");
  await page.goto(`${page.url()}?dialog=renew`);
  await expect(page.getByRole("dialog")).toContainText("Collect the pending ₹800 first");
});

for (const [label, daysAgo] of [["Today", 0], ["When the last plan ended", 4]] as const) {
  test(`renewing after a gap can start from: ${label}`, async ({ page }) => {
    await signIn(page);
    await openMember(page, "Vikram Singh"); // his 1 month plan ended 4 days ago
    await page.goto(`${page.url()}?dialog=renew`);
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("radio", { name: /^Today/ })).toBeChecked();
    await dialog.getByRole("radio", { name: new RegExp(`^${label}`) }).check();

    const start = addDays(new Date().toISOString().slice(0, 10), -daysAgo);
    const [from, to] = [start, addMonths(start, 1)].map(formatDate);
    await expect(dialog).toContainText(`New plan: ${from} to ${to}`);
    await dialog.getByRole("button", { name: "Paid in full" }).click();
    await dialog.getByRole("button", { name: "Renew", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(`${from} to ${to}`)).toBeVisible();
  });
}

test("a long gap can't be charged with a plan that would already be over", async ({ page }) => {
  await signIn(page);
  await page.goto("/members/new");
  await page.getByLabel("Name").fill("Long Gone");
  await page.getByLabel("Phone").fill("9111111111");
  await page.getByRole("button", { name: "Paid in full" }).click();
  await page.getByLabel("Start date").fill(addDays(new Date().toISOString().slice(0, 10), -100));
  await reviewAndSave(page);
  await expect(page.getByRole("heading", { level: 1, name: "Long Gone" })).toBeVisible();

  await page.getByRole("link", { name: "Renew", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const ended = dialog.getByRole("radio", { name: /^When the last plan ended/ });
  await expect(ended).toBeDisabled();
  await dialog.getByLabel("Plan", { exact: true }).selectOption({ index: 1 }); // 3 months reaches past today
  await expect(ended).toBeEnabled();
  await dialog.getByRole("radio", { name: /^Another date/ }).check();
  await dialog.getByLabel("Start date").fill("2020-01-01");
  await expect(dialog).toContainText("This plan would already be over.");
});

test("a wrong payment is corrected, then removed", async ({ page }) => {
  await signIn(page);
  await openMember(page, "Priya Patel"); // 3 months at ₹3,000, paid in full
  const paid = page.getByRole("link", { name: /^Correct payment of/ });
  await expect(paid).toHaveCount(1);
  await paid.click();
  const dialog = page.getByRole("dialog", { name: "Correct this payment" });
  await dialog.getByLabel("Amount (₹)").fill("300");
  await dialog.getByRole("button", { name: "Save correction" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("₹2,700 still to collect")).toBeVisible();

  await page.getByRole("link", { name: "Correct payment of ₹300" }).click();
  await dialog.getByRole("radio", { name: /^It was never paid/ }).check();
  await expect(dialog.getByLabel("Amount (₹)")).toBeHidden();
  await dialog.getByRole("button", { name: "Save correction" }).click();
  await expect(page.getByText("No payments yet.")).toBeVisible();
  await expect(page.getByText("₹3,000 still to collect")).toBeVisible();
});

test("a wrong plan and date are corrected", async ({ page }) => {
  await signIn(page);
  await openMember(page, "Priya Patel");
  await page.getByRole("link", { name: "Correct 3 Months" }).click();
  const dialog = page.getByRole("dialog", { name: "Correct this membership" });
  await dialog.getByLabel("Plan", { exact: true }).selectOption({ label: "1 Month, ₹1,200 for 1 month" });
  await expect(dialog).toContainText("correct the payment first");
  await dialog.getByLabel("Plan", { exact: true }).selectOption({ label: "6 Months, ₹5,400 for 6 months" });
  const start = new Date().toISOString().slice(0, 10);
  await dialog.getByLabel("Start date").fill(start);
  const [from, to] = [start, addMonths(start, 6)].map(formatDate);
  await expect(dialog).toContainText(`Runs ${from} to ${to}. Total ₹5,400, paid ₹3,000, due ₹2,400.`);
  await dialog.getByRole("button", { name: "Save correction" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(`${from} to ${to}`)).toBeVisible();
  await expect(page.getByText("₹2,400 still to collect")).toBeVisible();
});

test("renewing early can't cut off paid days, and a renewal can be undone", async ({ page }) => {
  await signIn(page);
  await openMember(page, "Karthik Nair"); // 55 days left
  const today = new Date().toISOString().slice(0, 10);
  const end = addDays(today, 55);
  await page.getByRole("link", { name: "Renew", exact: true }).click();
  const renew = page.getByRole("dialog", { name: "Renew Karthik Nair" });
  await expect(renew).toContainText(`when the current plan ends, on ${formatDate(end)}`);
  await renew.getByRole("button", { name: "Paid in full" }).click();
  await renew.getByLabel("Start date").fill(today);
  await renew.getByRole("button", { name: "Renew", exact: true }).click();
  await expect(renew).toBeVisible(); // the browser refuses the date
  expect(await renew.getByLabel("Start date").evaluate((el: HTMLInputElement) => el.validity.rangeUnderflow)).toBe(true);
  await renew.getByLabel("Start date").fill("");
  await renew.getByRole("button", { name: "Renew", exact: true }).click();
  await expect(renew).toBeHidden();
  await expect(page.getByText(`${formatDate(end)} to`)).toBeVisible();

  await page.getByRole("link", { name: /^Correct \d+ Months?$/ }).click();
  const dialog = page.getByRole("dialog", { name: "Correct this membership" });
  await dialog.getByRole("radio", { name: /^They didn't renew/ }).check();
  await expect(dialog).toContainText(`ending ${formatDate(end)}`);
  await dialog.getByRole("button", { name: "Save correction" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("55 days left")).toBeVisible();
  await expect(page.getByText(`${formatDate(end)} to`)).toBeHidden();
});

const card = (page: Page) => page.getByLabel("Membership", { exact: true });
async function leaveWithExtraDays(page: Page, amount?: string) {
  await page.getByRole("link", { name: "Mark as left" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("radio", { name: /^Yes/ }).check();
  if (amount) await dialog.getByLabel("Amount for these days").fill(amount);
  await dialog.getByRole("button", { name: "Mark as left" }).click();
  await expect(dialog).toBeHidden();
  await expect(card(page).getByText("Left gym", { exact: true })).toBeVisible();
}

test("extra days: owed on leaving, reduced by a concession on rejoining", async ({ page }) => {
  await signIn(page);
  await openMember(page, "Vikram Singh"); // 1 month at ₹1,200, ended 4 days ago
  await page.getByRole("link", { name: "Mark as left" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("radio", { name: /^No/ })).toBeChecked();
  await dialog.getByRole("radio", { name: /^Yes/ }).check();
  await expect(dialog.getByLabel("Amount for these days")).toHaveValue("160");
  await dialog.getByLabel("Last day they came").fill(addDays(new Date().toISOString().slice(0, 10), -2)); // left halfway
  await expect(dialog).toContainText("2 extra days");
  await expect(dialog.getByLabel("Amount for these days")).toHaveValue("80");
  await dialog.getByRole("button", { name: "Mark as left" }).click();
  await expect(dialog).toBeHidden();
  await expect(card(page)).toContainText("₹80 still to collect");
  await expect(page.getByText("Extra days", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Rejoin" }).click();
  await expect(dialog.getByRole("radio", { name: /^Collect all of it, ₹80/ })).toBeChecked();
  await dialog.getByRole("button", { name: "Paid in full" }).click();
  await expect(dialog).toContainText("They pay today: ₹1,280");
  await dialog.getByRole("radio", { name: /^Give a concession/ }).check();
  await dialog.getByLabel("They pay for the extra days").fill("30");
  await expect(dialog).toContainText("You let go of ₹50.");
  await expect(dialog).toContainText("They pay today: ₹1,230");
  await dialog.getByRole("button", { name: "Rejoin" }).click();
  await expect(dialog).toBeHidden();
  await expect(card(page).getByText("Active", { exact: true })).toBeVisible();
  await expect(page.getByText(/^₹50 concession/)).toBeVisible();
  await expect(page.getByText("still to collect")).toBeHidden();
  await expect(main(page).getByText("₹1,200", { exact: true }).first()).toBeVisible();
  await expect(main(page).getByText("₹30", { exact: true }).first()).toBeVisible();
});

test("extra days can be let go of completely", async ({ page }) => {
  await signIn(page);
  await openMember(page, "Vikram Singh");
  await leaveWithExtraDays(page, "500");
  await page.getByRole("link", { name: "Rejoin" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("radio", { name: /^Give a concession/ }).check();
  await dialog.getByLabel("They pay for the extra days").fill("0");
  await dialog.getByRole("button", { name: "Paid in full" }).click();
  await dialog.getByRole("button", { name: "Rejoin" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/^₹500 concession/)).toBeVisible();
  await expect(page.getByText("Settled", { exact: true })).toBeVisible();
});

test("a normal pending payment never gets a concession", async ({ page }) => {
  await signIn(page);
  await page.goto("/members/new");
  await page.getByLabel("Name", { exact: true }).fill("Owes Both");
  await page.getByLabel("Phone").fill("9222222222");
  await page.getByLabel("Paid now").fill("1000"); // ₹200 of the plan stays unpaid
  await page.getByLabel("Start date").fill(addDays(new Date().toISOString().slice(0, 10), -40));
  await reviewAndSave(page);
  await expect(page.getByRole("heading", { level: 1, name: "Owes Both" })).toBeVisible();
  await leaveWithExtraDays(page, "300");

  await expect(page.getByRole("link", { name: "Rejoin" })).toBeHidden();
  await page.goto(`${page.url()}?dialog=renew`);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Collect the pending ₹200 first");
  await expect(dialog.getByText("concession")).toHaveCount(0);
  await dialog.getByRole("link", { name: "Record payment" }).click();
  await dialog.getByRole("link", { name: /₹200 due/ }).click();
  await dialog.getByRole("button", { name: "Record payment" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("link", { name: "Rejoin" }).click();
  await expect(dialog.getByRole("radio", { name: /^Collect all of it, ₹300/ })).toBeVisible();
});

test("reports: plain answers that lead to the right people", async ({ page }) => {
  await signIn(page);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Reports" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
  await expect(main(page).getByText("This month so far.")).toBeVisible();
  await page.getByRole("link", { name: "Last month" }).click();
  await expect(main(page).getByText("All of last month. The month before:")).toBeVisible();
  await page.getByRole("link", { name: "6 months" }).click();
  await expect(main(page).getByText("Best month:")).toBeVisible();
  await expect(main(page).getByText("2 members haven't renewed.")).toBeVisible();
  await page.getByRole("link", { name: "See overdue members" }).click();
  await expect(page).toHaveURL(/view=overdue/);
  await page.goto("/insights");
  await page.getByRole("link", { name: "See who", exact: true }).click();
  await expect(page).toHaveURL(/view=pending/);
});

test("reports: a new gym with no members", async ({ page }) => {
  await signIn(page, "new");
  await page.getByLabel("Gym name").fill("Empty Gym");
  await page.getByLabel("Your name").fill("Owner");
  await page.getByLabel("Mobile number").fill("9333333333");
  await page.getByRole("button", { name: "Get started" }).click();
  await page.waitForURL("**/dashboard");
  await page.goto("/insights?period=six");
  await expect(page.getByText("No payments in the last 6 months.")).toBeVisible();
  await expect(page.getByText("Every member has paid in full.")).toHaveCount(0);
  await expect(page.getByText("No members yet.").first()).toBeVisible();
});

test("search, filters and pages live in the address", async ({ page }) => {
  await signIn(page);
  await page.goto("/members");
  await expect(page.getByText("24 members")).toBeVisible();
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await page.getByRole("searchbox").fill("priya");
  await expect(page).toHaveURL(/\/members\?q=priya$/);
  await expect(main(page).getByRole("table").getByRole("link")).toHaveText(["Priya Patel"]);
  await page.getByRole("link", { name: "Women" }).click();
  await expect(page).toHaveURL(/q=priya&gender=Female/);
  await page.reload();
  await expect(main(page).getByRole("table").getByRole("link")).toHaveText(["Priya Patel"]);
  await page.goto("/members?page=99");
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
});

test("editing a member keeps the rest of their details", async ({ page }) => {
  await signIn(page);
  await openMember(page, "Priya Patel");
  await page.getByRole("link", { name: "Edit profile" }).click();
  await page.getByLabel("Address").fill("12 MG Road");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).not.toHaveURL(/edit/);
  await expect(page.getByText("12 MG Road")).toBeVisible();
  await expect(page.getByText("Female")).toBeVisible();
});

test("deleting a member takes everything about them along, and nobody else", async ({ page, request }) => {
  await signIn(page);
  await page.goto("/training");
  await openMember(page, "Priya Patel");
  await page.getByRole("link", { name: "Edit profile" }).click();
  await page.getByLabel("Change photo").or(page.getByLabel("Add photo")).setInputFiles("public/icon-512.png");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).not.toHaveURL(/edit/);
  const photo = await main(page).locator("img").first().getAttribute("src");
  expect((await request.get(photo!)).status()).toBe(200);
  const path = new URL(page.url()).pathname;

  await page.getByRole("link", { name: "Delete member" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete Priya Patel?" });
  await expect(dialog).toContainText("they paid also goes out of your reports");
  await dialog.getByRole("button", { name: "Keep member" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("link", { name: "Delete member" }).click();
  await dialog.getByRole("button", { name: "Delete forever" }).click();
  await expect(page.getByText("Priya Patel deleted")).toBeVisible();
  await expect(page).toHaveURL(/\/members$/);
  await expect(main(page).getByRole("table").getByRole("link", { name: "Sneha Iyer" })).toBeVisible();
  await expect(main(page).getByRole("table").getByRole("link", { name: "Priya Patel" })).toHaveCount(0);
  expect((await request.get(photo!)).status()).not.toBe(200);
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Priya Patel");
  await expect(page.getByText("Priya Patel")).toHaveCount(0);
  // The phone number is free again
  await page.goto("/members?q=priya");
  await expect(main(page).getByRole("table")).toHaveCount(0);
});

test("plans can be edited and turned off", async ({ page }) => {
  await signIn(page);
  await page.goto("/plans");
  await page.getByRole("link", { name: "Edit 1 Month" }).click();
  await page.getByLabel("Price").fill("1300");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("₹1,300")).toBeVisible();
  await page.getByRole("switch", { name: "Sell 1 Month" }).click();
  await expect(page.getByText("Plan turned off")).toBeVisible();
  await page.goto("/members/new");
  await expect(page.getByLabel("Plan", { exact: true }).locator("option")).toHaveCount(3);
});

test("keyboard: shortcuts, dialog focus and Escape", async ({ page }) => {
  await signIn(page);
  // Keys do nothing until the page's code has loaded, so try again if the first press was too early.
  await expect(async () => {
    await page.keyboard.press("m");
    await expect(page).toHaveURL(/\/members$/, { timeout: 1000 });
  }).toPass();
  await page.keyboard.press("/");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.keyboard.type("nri"); // letters must not trigger shortcuts here
  await expect(page).toHaveURL(/q=nri/);

  await page.goto("/plans");
  await page.getByRole("link", { name: "Edit 1 Month" }).press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).toHaveURL(/\/plans$/);
});

test("an ended GymScribe plan blocks changes and explains why", async ({ page }) => {
  await signIn(page, "expired");
  await expect(page.getByText("Your GymScribe plan ended on")).toBeVisible();
  await expect(main(page).getByRole("button", { name: "Add member" })).toBeDisabled();
  const ended = page.getByRole("heading", { name: "Your GymScribe plan has ended" });

  await page.goto("/renewals?view=overdue");
  await expect(main(page).getByRole("button", { name: /^Renew / }).first()).toBeDisabled();
  await expect(main(page).getByRole("link", { name: /WhatsApp/ }).first()).toBeVisible();

  await openMember(page, "Vikram Singh");
  for (const name of ["Edit profile", "Renew", "Mark as left"]) await expect(main(page).getByRole("button", { name, exact: true })).toBeDisabled();
  await expect(main(page).getByRole("link", { name: "Receipt" }).first()).toBeVisible();

  await page.screenshot({ path: "test-results/screens/ended-member.png" });

  // Old links and the phone's plus button explain it before anyone fills in a form.
  const member = new URL(page.url()).pathname;
  for (const path of [`${member}?dialog=renew`, `${member}?dialog=pay`, `${member}?dialog=inactive`, `${member}/edit`, "/members/new"]) {
    await page.goto(path);
    await expect(ended).toBeVisible();
    await expect(page.locator("main form, dialog[open] form")).toHaveCount(0);
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: "test-results/screens/ended-add-member-phone.png" });
  await main(page).getByRole("link", { name: "Renew GymScribe" }).click();
  await expect(page).toHaveURL(/settings\/billing/);
  await expect(main(page).getByText("Ended", { exact: true }).first()).toBeVisible();
});

test("logo upload appears on receipts", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings/invoice");
  // A big WebP full of detail: WhatsApp receipts can't use it as it is.
  const buffer = Buffer.from(await page.evaluate(() => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 2400, height: 2400 });
    const context = canvas.getContext("2d")!;
    const image = context.createImageData(2400, 2400);
    for (let i = 0; i < image.data.length; i++) image.data[i] = i % 4 === 3 ? 255 : Math.random() * 256;
    context.putImageData(image, 0, 0);
    return canvas.toDataURL("image/webp", 0.95).split(",")[1];
  }), "base64");
  expect(buffer.length).toBeGreaterThan(2_000_000);
  await page.getByLabel("Add logo").setInputFiles({ name: "logo.webp", mimeType: "image/webp", buffer });
  await expect(page.getByText("Logo updated")).toBeVisible();
  const logo = page.getByRole("article").locator("img");
  await expect(logo).toBeVisible();
  const saved = await page.request.get((await logo.getAttribute("src"))!);
  const file = await saved.body();
  expect(file.length).toBeLessThan(2_000_000);
  expect(file.subarray(1, 4).toString()).toBe("PNG");
  expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([600, 600]);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 700 } });

  test("the chosen list, a wrong field and a dialog's button are all in sight", async ({ page }) => {
    await signIn(page);
    await page.goto("/renewals?view=pending");
    await expect(main(page).locator("nav [aria-current]")).toBeInViewport({ ratio: 1 });

    await page.goto("/members/new");
    await page.getByLabel("Name").fill("Asha");
    await page.getByLabel("Phone").fill("12");
    await main(page).getByRole("button", { name: "Review" }).click();
    await expect(page.getByLabel("Phone")).toBeFocused();
    const [field, bar] = await Promise.all([page.getByLabel("Phone").boundingBox(), page.getByRole("banner").boundingBox()]);
    expect(field!.y).toBeGreaterThan(bar!.y + bar!.height);

    await page.goto("/members?q=venkata");
    await page.goto((await main(page).getByRole("link", { name: /^Venkata/ }).getAttribute("href")) + "?dialog=renew");
    await expect(page.getByRole("dialog").getByRole("button", { name: "Renew" })).toBeInViewport({ ratio: 1 });
  });
});

test("Home renews in one tap, or collects what is due first", async ({ page }) => {
  await signIn(page);
  await main(page).getByRole("link", { name: "Renew Rahul Sharma" }).click();
  await expect(page.getByRole("dialog", { name: "Renew Rahul Sharma" })).toBeVisible();
  await page.goto("/dashboard");
  await main(page).getByRole("link", { name: "Record payment for Divya Menon" }).click();
  await expect(page.getByRole("dialog", { name: "Record payment" })).toBeVisible();
});

test("the owner can pick the white or dark theme, and it is kept", async ({ page }) => {
  const theme = (name: string) => expect(page.locator("html")).toHaveAttribute("data-theme", name);
  await page.emulateMedia({ colorScheme: "dark" });
  await signIn(page);
  await theme("dark"); // follows the device until the owner chooses
  await page.goto("/settings");
  await page.getByText("White", { exact: true }).click();
  await theme("light");
  await expect(page.locator("html")).toHaveCSS("background-color", "rgb(243, 246, 249)");
  await page.reload();
  await theme("light");
  await expect(page.getByRole("radio", { name: "White" })).toBeChecked();
  await page.getByText("Same as device", { exact: true }).click();
  await theme("dark");
  await page.emulateMedia({ colorScheme: "light" });
  await theme("light");
});

test("the theme can be changed even when the script in the page never ran", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await signIn(page);
  // Chrome doesn't know where a page handed over by a test came from, so it asks before letting it read from this computer.
  await page.context().grantPermissions(["local-network-access"]);
  // React can build the page again without a full load, and then the browser skips the script.
  await page.route("**/settings", async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    expect(html).toContain("document.documentElement.dataset.theme=");
    await route.fulfill({ response, body: html.replace("document.documentElement.dataset.theme=", "var skipped=") });
  });
  await page.goto("/settings");
  await page.getByText("White", { exact: true }).click();
  await expect(page.locator("html")).toHaveCSS("background-color", "rgb(243, 246, 249)");
  await page.getByText("Dark", { exact: true }).click();
  await expect(page.locator("html")).toHaveCSS("background-color", "rgb(19, 25, 32)");
});

test("sign out, and deleting an account needs the exact name", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings?dialog=delete");
  await page.getByLabel(/to confirm/).fill("wrong");
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByText("Type the gym name exactly as shown.")).toBeVisible();
  await page.getByLabel(/to confirm/).fill("Iron Temple Fitness");
  await page.getByRole("button", { name: "Delete everything" }).click();
  await page.waitForURL("**/");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);

  await signIn(page);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");
});

test("unknown members and pages show a clear message", async ({ page }) => {
  await signIn(page);
  for (const path of ["/members/not-an-id", `/members/${randomUUID()}`]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "We couldn't find that" })).toBeVisible();
  }
});

test("scrolling or the arrow keys never change an amount that was typed", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await signIn(page);
  await page.goto("/members/new");
  const paid = page.getByLabel("Paid now (₹)");
  await paid.fill("1200");
  await paid.hover();
  for (let i = 0; i < 9; i++) await page.mouse.wheel(0, 100);
  await page.waitForTimeout(300);
  await expect(paid).toHaveValue("1200");
  await paid.focus();
  for (const key of ["ArrowDown", "ArrowUp", "ArrowUp"]) await page.keyboard.press(key);
  await expect(paid).toHaveValue("1200");
  // Typing still works as before
  await paid.fill("999.50");
  await expect(paid).toHaveValue("999.50");
});

test("a member's row never covers the tabs or Add member, even where a table row can't hold its own cover", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signIn(page);
  for (const name of ["Women", "Left gym", "Overdue", "Add member"]) {
    await page.goto("/members");
    await main(page).getByRole("table").waitFor();
    await page.addStyleTag({ content: "tr { position: static !important }" }); // Safari 17 ignores position on a table row
    await page.waitForTimeout(1500); // the list has slid into place
    const box = (await main(page).getByRole("link", { name, exact: true }).boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name === "Add member" ? "Add member" : "Members");
    await expect(page).toHaveURL(name === "Add member" ? /\/members\/new$/ : /\/members\?/);
  }
  // Tapping anywhere on a row still opens that member
  await page.goto("/members");
  await main(page).getByRole("row", { name: /Aditya Rao/ }).getByRole("cell").last().click();
  await expect(page.getByRole("heading", { level: 1, name: "Aditya Rao" })).toBeVisible();
});
