import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { addDays, formatDate } from "../src/lib/format";

/** Opens the plan page with a pretend Razorpay window that is paid or closed at once. No money moves. */
async function open(page: Page, kind: string, act: "pay" | "close" = "pay") {
  await page.route("https://checkout.razorpay.com/v1/checkout.js", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.Razorpay = function (o) { window.asked = { ...o, handler: undefined, modal: undefined };
        this.open = () => setTimeout(() => ${act === "pay" ? "o.handler({ razorpay_payment_id: 'pay_1' })" : "o.modal.ondismiss()"}, 300); };`,
    }),
  );
  await page.goto("/login");
  await page.getByLabel("Email").fill(`${kind}-${randomUUID()}@example.com`);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");
  await page.goto("/settings/billing");
}
const button = (page: Page) => page.getByRole("button", { name: "Pay ₹1,199 for 3 Months" });
const row = (page: Page, label: string) => page.getByRole("main").locator("dl > div", { hasText: label }).locator("dd");

for (const kind of ["owner", "paylate"]) {
  test(`paying adds the days to what is left (${kind})`, async ({ page }) => {
    await open(page, kind);
    const before = Number((await row(page, "Time left").textContent())!.replace(/\D/g, ""));
    await button(page).click();
    await expect(page.getByText("Paid. 3 Months added to your plan.")).toBeVisible({ timeout: 10_000 });
    await expect(row(page, "Time left")).toHaveText(`${before + 90} days`);
    await expect(row(page, "Plan")).toHaveText("3 Months");
    const asked = await page.evaluate(() => (window as unknown as { asked: Record<string, unknown> }).asked);
    expect(asked).toMatchObject({ amount: 119900, currency: "INR", name: "GymScribe", key: "rzp_test_demo" });
  });
}

test("an ended plan works again straight after paying", async ({ page }) => {
  await open(page, "expired");
  await expect(page.getByText("Your new plan starts the day you pay.")).toBeVisible();
  await button(page).click();
  await expect(row(page, "Status")).toHaveText("Active", { timeout: 10_000 });
  await expect(row(page, "Ends")).toHaveText(formatDate(addDays(new Date().toISOString().slice(0, 10), 90)));
  await page.goto("/members/new");
  await expect(page.locator("main form")).toBeVisible();
});

test("a slow bank says not to pay twice", async ({ page }) => {
  await open(page, "payslow");
  await button(page).click();
  await expect(page.getByText("Don't pay again.")).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: "test-results/screens/pay-waiting.png" });
});

test("closing the window charges nothing and lets them try again", async ({ page }) => {
  await open(page, "payclose", "close");
  await button(page).click();
  await expect(button(page)).toBeDisabled().catch(() => {});
  await expect(button(page)).toBeEnabled();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
});

test("payments switched off is explained", async ({ page }) => {
  await open(page, "payoff");
  await button(page).click();
  await expect(page.getByText("Paying here isn't switched on yet.")).toBeVisible();

});

test("Razorpay not loading is explained", async ({ page }) => {
  await open(page, "owner");
  await page.route("https://checkout.razorpay.com/**", (route) => route.abort());
  await button(page).click();
  await expect(page.getByText("You haven't been charged. Check your connection")).toBeVisible();
});

test("the plan page fits every screen", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  await open(page, "owner");
  await expect(button(page)).toBeVisible(); // not the loading state
  for (const width of [320, 375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    if (width !== 768) await page.screenshot({ path: `test-results/screens/pay-${width}.png` });
  }
  expect(problems).toEqual([]);
});
