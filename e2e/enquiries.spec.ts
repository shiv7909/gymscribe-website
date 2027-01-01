import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const id = () => randomUUID().slice(0, 8);
const siteAt = (slug: string) => `http://${slug}.localhost:${process.env.E2E_PORT ?? 3100}/`;

async function signIn(page: Page, email: string, to: string) {
  await page.goto(to);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
}
/** A gym whose website is live. */
async function withWebsite(page: Page, slug: string) {
  await page.route("https://checkout.razorpay.com/v1/checkout.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: `window.Razorpay = function (o) { this.open = () => setTimeout(() => o.handler({}), 200); };` }));
  await signIn(page, `year-ask-${id()}@example.com`, "/website?template=iron");
  await page.waitForURL("**/website?template=iron");
  await page.goto("/website#pay");
  await page.getByLabel("Pick a name people can remember").fill(slug);
  await page.getByRole("button", { name: "Pay ₹4,999 for your website" }).click();
  await expect(page.getByRole("link", { name: /Open website/ })).toBeVisible({ timeout: 15_000 });
}
async function ask(page: Page, slug: string, name: string, phone: string) {
  await page.route("https://www.google.com/maps**", (route) => route.fulfill({ contentType: "text/html", body: "map" }));
  await page.goto(siteAt(slug));
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Your mobile number").fill(phone);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

test("a visitor's form reaches the owner, who calls them and adds them as a member", async ({ page, browser }) => {
  const slug = `gym-${id()}`, problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await withWebsite(page, slug);
  const visitor = await (await browser.newContext({ viewport: { width: 375, height: 760 } })).newPage();
  for (const [name, phone] of [["Asha Rao", "9123456780"], ["Rahul <b>", "98765 43210"]]) {
    await ask(visitor, slug, name, phone);
    await expect(visitor.getByText(`Sent. Thank you, ${name}.`)).toBeVisible();
  }
  await visitor.close(); // or its 3D picture keeps the computer busy for the rest of this test

  await page.goto("/dashboard");
  await page.getByRole("link", { name: /2 new enquiries from your website/ }).click();
  const row = (name: string) => page.locator("main li").filter({ hasText: name }).filter({ has: page.getByRole("heading") });
  await expect(row("Rahul <b>")).toContainText("98765 43210");
  await expect(row("Rahul <b>")).toContainText(/Today, \d+:\d\d/);
  await expect(row("Rahul <b>").getByRole("link", { name: "Call Rahul <b>" })).toHaveAttribute("href", "tel:+919876543210");
  await expect(row("Rahul <b>").getByRole("link", { name: /^WhatsApp/ })).toHaveAttribute("href", "https://wa.me/919876543210");
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `at ${width}`).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/screens/enquiries-${width}.png`, fullPage: true });
  }

  await row("Rahul <b>").getByLabel("Mark as").selectOption("Called");
  await expect(row("Rahul <b>")).toHaveCount(0); // it moves to the next list
  await page.getByRole("link", { name: /^Called/ }).click();
  await expect(row("Rahul <b>")).toBeVisible();

  // The name and number are filled in already
  await page.getByRole("link", { name: /^New/ }).click();
  await row("Asha Rao").getByRole("link", { name: "Add member" }).click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Asha Rao");
  await expect(page.getByLabel("Phone", { exact: true })).toHaveValue("9123456780");
  await page.getByLabel("Paid now (₹)").fill("0");
  await page.getByRole("button", { name: "Review" }).click();
  await page.getByRole("button", { name: "Confirm and save" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Asha Rao" })).toBeVisible();
  await page.goto("/enquiries?show=joined");
  await expect(row("Asha Rao")).toBeVisible();

  await page.goto("/enquiries?show=all");
  await row("Rahul <b>").getByRole("link", { name: /^Delete/ }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Enquiry deleted")).toBeVisible();
  await page.goto("/enquiries?show=all");
  await expect(row("Asha Rao")).toBeVisible();
  await expect(row("Rahul <b>")).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("a visitor is told when it wasn't sent, and nothing typed is lost", async ({ page, browser }) => {
  const slug = `gym-${id()}`;
  await withWebsite(page, slug);
  const visitor = await (await browser.newContext()).newPage();
  await visitor.route("**/rpc/send_website_enquiry", (route) => route.abort());
  await ask(visitor, slug, "Rahul", "9876543210");
  await expect(visitor.getByText("It wasn’t sent. Check your internet and try again.")).toBeVisible();
  await expect(visitor.getByRole("link", { name: "Send it on WhatsApp instead" })).toHaveAttribute("href", /^https:\/\/wa\.me\/919000000000\?text=Hi!%20I%E2%80%99m%20Rahul/);
  await expect(visitor.getByLabel("Your name")).toHaveValue("Rahul");
  await visitor.unroute("**/rpc/send_website_enquiry");
  await visitor.getByRole("button", { name: "Send", exact: true }).click();
  await expect(visitor.getByText("Sent. Thank you, Rahul.")).toBeVisible();
});

test("a gym without a live website is told where enquiries come from", async ({ page }) => {
  await signIn(page, `year-none-${id()}@example.com`, "/enquiries");
  await expect(page.getByRole("heading", { name: "Enquiries come from your gym website" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See the gym website" })).toHaveAttribute("href", "/website");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Enquiries" })).toHaveCount(0);
});
