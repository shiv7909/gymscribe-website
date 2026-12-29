import { expect, test } from "@playwright/test";
import { TEMPLATES as SAMPLES } from "../src/lib/website/content";

// The map is Google's own page. Tests don't ask Google for it.
test.beforeEach(({ page }) => page.route("https://www.google.com/maps**", (route) => route.fulfill({ contentType: "text/html", body: "map" })));

test("the website page carries the gym's name into the samples and the order", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/build-your-website");
  await expect(page.getByLabel("Your gym’s name")).toHaveCSS("opacity", "1");
  await page.getByLabel("Your gym’s name").fill("Shakti <b> Gym");
  await expect(page.locator(".address")).toHaveText("shaktibgym.gymscribe.in");
  await expect(page.locator(".yours")).toHaveText("shaktibgym.gymscribe.in");
  await page.getByRole("button", { name: "Kahan hai? Kab khula hai?" }).click();
  await expect(page.getByRole("heading", { name: "Address, timings and directions" })).toBeVisible();
  await expect(page.locator("[data-reply]:visible")).toHaveCount(1);
  await expect(page.locator(".looks a")).toHaveCount(SAMPLES.length);
  await expect(page.locator("#want input[type=radio]")).toHaveCount(SAMPLES.length);
  for (const t of SAMPLES) await expect(page.locator(`.looks a[href*="/build-your-website/${t}?gym="]`)).toHaveCount(1);
  await page.getByRole("link", { name: /Open Iron/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Shakti <b> Gym");
  expect(errors).toEqual([]);
});

for (const sample of SAMPLES)
  for (const width of [360, 1280])
    test(`${sample} works at ${width}px`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/build-your-website/${sample}?gym=Sri%20Venkateshwara%20Fitness%20Zone`);
      await expect(page.locator("#scene")).toHaveClass("on");
      await expect(page.locator(".top .name")).toHaveText("Sri Venkateshwara Fitness Zo".slice(0, 28));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.getByLabel("Your gym’s name").fill("Om Gym");
      await expect(page.locator(".top .name")).toHaveText("Om Gym");
      await expect(page.getByLabel("Your gym’s name")).toHaveCSS("color", "rgb(243, 246, 249)");
      await expect(page.getByRole("link", { name: "Get this" })).toHaveAttribute("href", `/website?template=${sample}&color=0&gym=Om+Gym`);
      const before = await page.evaluate(() => document.documentElement.style.getPropertyValue("--accent"));
      await page.locator(".dot input").nth(2).check();
      expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--accent"))).not.toBe(before);
      await page.getByLabel("Your name").fill("Rahul");
      await expect(page.locator("#trial output")).toContainText("I’m Rahul.");
      await page.getByRole("button", { name: "Send on WhatsApp" }).click();
      await expect(page.locator("#trial [role=status]")).toContainText("This is a sample");
      expect(errors).toEqual([]);
    });

test("a longer plan can be chosen on the barbell page", async ({ page }) => {
  await page.goto("/build-your-website/iron");
  await page.getByRole("button", { name: /12 months/ }).click();
  await expect(page.getByRole("link", { name: "Join for 12 months" })).toBeVisible();
});

test("the ropes shake while the button is held", async ({ page }) => {
  await page.goto("/build-your-website/rope");
  await expect(page.locator("#scene")).toHaveClass("on");
  await page.locator("#shake").hover();
  await page.mouse.down();
  await expect(page.locator("#shake")).toHaveClass(/held/);
  await page.mouse.up();
  await expect(page.locator("#shake")).not.toHaveClass(/held/);
});

for (const sample of ["steel", "plate", "bell", "titan", "rope"])
  test(`${sample} changes with the plan`, async ({ page }) => {
    await page.goto(`/build-your-website/${sample}`);
    const last = page.locator("#plan button").last();
    await last.click();
    await expect(last).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#plan [aria-pressed=true]")).toHaveCount(1);
    await expect(page.getByRole("link", { name: `Join for ${await last.locator("b").textContent()}` })).toBeVisible();
  });

test("visitors see the rating, whether the gym is open, and answers", async ({ page }) => {
  test.slow(); // eight 3D pages, drawn without a graphics card
  for (const sample of SAMPLES) {
    await page.goto(`/build-your-website/${sample}`);
    await expect(page.locator(".quick")).toContainText(/on Google, \d+ ratings/);
    await expect(page.locator(".quick [data-hours]")).toHaveText(/^(Open|Closed)/);
    await expect(page.locator(".first li").first()).toBeVisible();
    const question = page.locator(".questions details").first();
    await question.locator("summary").click();
    await expect(question.locator("p")).toBeVisible();
  }
});

test("the samples stay readable without 3D and with less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  for (const sample of SAMPLES) {
    await page.goto(`/build-your-website/${sample}`);
    await expect(page.locator("html")).toHaveClass(/no3d/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("[data-in]").first()).toHaveCSS("opacity", "1");
  }
});
