import { expect, test } from "@playwright/test";

const sizes = { phone: [320, 700], tablet: [768, 1024], laptop: [1024, 768], desktop: [1440, 900] } as const;
const paths = [
  "/", "/login", "/start", "/dashboard", "/members", "/members/new", "/renewals", "/renewals?view=overdue", "/renewals?view=pending", "/plans",
  "/plans?edit=new", "/insights", "/settings", "/settings/invoice", "/settings/billing",
];

for (const [name, [width, height]] of Object.entries(sizes)) {
  test(`${name} (${width}px): pages fit, load cleanly and have one main heading`, async ({ page }) => {
    test.setTimeout(60_000);
    const problems: string[] = [];
    page.on("console", (m) => m.type() === "error" && problems.push(`${page.url()}: ${m.text()}`));
    page.on("pageerror", (e) => problems.push(`${page.url()}: ${e.message}`));
    await page.setViewportSize({ width, height });

    async function check(path: string) {
      await page.goto(path, { waitUntil: "networkidle" });
      await expect(page.locator("h1:visible")).toHaveCount(1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (overflow > 0) problems.push(`${path}: ${overflow}px wider than the screen`);
      await page.screenshot({ path: `test-results/screens/${name}${path.replace(/\W+/g, "-")}.png`, fullPage: true });
    }

    for (const path of paths.slice(0, 2)) await check(path);
    await page.getByLabel("Email").fill(`owner-${name}@example.com`);
    await page.getByRole("button", { name: "Send code" }).click();
    await page.getByLabel("6-digit code").fill("123456");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL("**/dashboard");
    for (const path of paths.slice(2)) await check(path);

    await page.goto("/members?q=venkata");
    const href = await page.getByRole("link", { name: /^Venkata/ }).getAttribute("href");
    for (const suffix of ["", "?dialog=renew", "/edit"]) await check(href + suffix);
    await page.goto(href!);
    await check((await page.getByRole("link", { name: "Receipt" }).first().getAttribute("href"))!);
    expect(problems).toEqual([]);
  });
}
