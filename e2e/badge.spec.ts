import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

/** Netlify's badge on the live website: its place, and the 194 by 61 pixels where it takes the taps. */
async function withBadge(page: Page) {
  await page.evaluate(() => {
    if (document.getElementById("nl-badge-frame")) return;
    const badge = document.createElement("div");
    badge.id = "nl-badge-frame";
    badge.style.cssText = "position:fixed;right:0;bottom:0;width:194px;height:61px;z-index:2147483645;background:#132832";
    document.body.append(badge);
  });
}
/** At the end of the page, everything that can be tapped but is under the badge. */
const covered = (page: Page) => page.evaluate(() => {
  document.documentElement.style.scrollBehavior = "auto";
  scrollTo(0, document.documentElement.scrollHeight);
  const badge = document.getElementById("nl-badge-frame")!.getBoundingClientRect();
  return [...document.querySelectorAll<HTMLElement>("a, button, input, select, textarea, summary")]
    .filter((one) => one.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !one.closest("nextjs-portal"))
    .filter((one) => { const box = one.getBoundingClientRect(); return box.width > 1 && box.right > badge.left && box.left < badge.right && box.bottom > badge.top + 1 && box.top < badge.bottom; })
    .map((one) => (one.getAttribute("aria-label") ?? one.textContent ?? "").trim().slice(0, 40));
});

for (const [name, size] of [["small phone", { width: 320, height: 568 }], ["phone", { width: 390, height: 760 }], ["computer", { width: 1280, height: 720 }]] as const) {
  test(`Netlify's badge covers nothing on public pages (${name})`, async ({ page }) => {
    test.slow(); // 3D pages, drawn without a graphics card
    await page.setViewportSize(size);
    for (const path of ["/", "/login", "/start", "/privacy-policy", "/build-your-website", "/build-your-website/iron", "/build-your-website/bloom"]) {
      await page.goto(path);
      await withBadge(page);
      await expect.poll(() => covered(page), { message: path, timeout: 20_000 }).toEqual([]);
    }
  });

  test(`Netlify's badge covers nothing in the app (${name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/login");
    await page.getByLabel("Email").fill(`owner-${randomUUID()}@example.com`);
    await page.getByRole("button", { name: "Send code" }).click();
    await page.getByLabel("6-digit code").fill("123456");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL("**/dashboard");
    for (const path of ["/dashboard", "/members", "/members/new", "/renewals", "/insights", "/plans", "/settings", "/settings/billing", "/website#details"]) {
      await page.goto(path);
      await expect(page.getByRole("heading").first()).toBeVisible();
      await expect(page.locator("svg.gym-loader")).toHaveCount(0);
      await withBadge(page);
      await expect.poll(() => covered(page), { message: path, timeout: 20_000 }).toEqual([]);
    }
  });
}
