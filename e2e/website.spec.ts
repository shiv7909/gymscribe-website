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
      const name = page.getByRole("heading", { level: 1 });
      await expect(name).toHaveText("Sri Venkateshwara Fitness Zo");
      // The picture is first. Words end where its solid side ends, and on a phone they only touch its faded edge. The one main button can be seen at once, and prices come straight after.
      const [picture, words] = [(await page.locator(".pic").boundingBox())!, (await page.locator(".hello").boundingBox())!];
      if (width < 800) expect(words.y).toBeGreaterThanOrEqual(picture.y + picture.height * 0.9);
      else expect(words.x + words.width).toBeLessThanOrEqual(picture.x + picture.width * 0.21);
      await expect(page.locator(".hello .btn")).toHaveCount(1);
      expect(await page.locator(".hero + section").getAttribute("id")).toBe("plans");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.getByLabel("Your gym’s name").fill("Om Gym");
      await expect(name).toHaveText("Om Gym");
      await expect(page.getByLabel("Your gym’s name")).toHaveCSS("color", "rgb(243, 246, 249)");
      await expect(page.getByRole("link", { name: "Get this" })).toHaveAttribute("href", `/website?template=${sample}&color=0&gym=Om+Gym`);
      const before = await page.evaluate(() => document.documentElement.style.getPropertyValue("--accent"));
      await page.locator(".dot input").nth(2).check();
      expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--accent"))).not.toBe(before);
      // Every look has the form, WhatsApp and a call
      await expect(page.locator(".direct a")).toHaveText(["Call", "WhatsApp"]);
      await page.getByRole("button", { name: "Send", exact: true }).click();
      await expect(page.locator("#trial [role=status]")).toBeEmpty(); // the name and number are needed
      await page.getByLabel("Your name").fill("Rahul");
      await page.getByLabel("Your mobile number").fill("98765 43210");
      await page.getByRole("button", { name: "Send", exact: true }).click();
      await expect(page.locator("#trial [role=status]")).toContainText("This is a sample");
      expect(errors).toEqual([]);
    });

test("tapping a price or a trainer puts that in the form", async ({ page }) => {
  await page.goto("/build-your-website/iron");
  await expect(page.locator("#scene")).toHaveClass("on");
  await page.getByRole("link", { name: /12 months/ }).click();
  await expect(page.getByText("You chose 12 months.")).toBeInViewport();
  await expect(page.locator("#trial [name=plan]")).toHaveValue("12 months");
  await expect(page.getByLabel("What do you want to ask?")).toHaveValue("Fees and joining");
  await page.getByRole("link", { name: "Ask a question to Meena Joshi" }).click();
  await expect(page.getByLabel("What do you want to ask?")).toHaveValue("Trainer Meena Joshi");
});

test("the ropes shake while the picture is pressed", async ({ page }) => {
  await page.goto("/build-your-website/rope");
  const picture = page.locator("#scene");
  await expect(picture).toHaveClass("on");
  await picture.hover();
  await page.mouse.down();
  await expect(picture).toHaveClass(/held/);
  await page.mouse.up();
  await expect(picture).not.toHaveClass(/held/);
});

test("visitors see the rating, whether the gym is open, and answers", async ({ page }) => {
  test.slow(); // eight 3D pages, drawn without a graphics card
  for (const sample of SAMPLES) {
    await page.goto(`/build-your-website/${sample}`);
    await expect(page.locator(".quick")).toContainText(/on Google, \d+ ratings/);
    await expect(page.locator(".quick [data-hours]")).toHaveText(/^(Open|Closed)/);
    const question = page.locator(".questions details:not(.first, .rules)").first();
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
    await expect.poll(() => page.locator(".pic img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(300);
  }
});

test("the page works before the big 3D file has arrived", async ({ page }) => {
  await page.route("**/build-your-website/js/shared-*.js", async (route) => {
    const file = await route.fetch(), body = await file.body();
    if (body.length < 100_000) await route.fulfill({ response: file, body }); // the big one never comes
  });
  await page.goto("/build-your-website/iron?gym=Om%20Gym", { waitUntil: "commit" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Om Gym");
  await expect(page.locator(".quick [data-hours]")).toHaveText(/^(Open|Closed)/);
  await page.getByRole("link", { name: /12 months/ }).click();
  await expect(page.getByText("You chose 12 months.")).toBeVisible();
  await expect(page.locator("#scene")).not.toHaveClass("on");
});

test("each part comes in as it is reached, and nothing is hidden from someone who wants less motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/build-your-website/pulse");
  const visit = page.locator("#visit form");
  await expect(visit).toHaveClass(/wait/);
  await visit.scrollIntoViewIfNeeded();
  await expect(visit).toHaveClass(/come/);
  await expect(visit).toHaveCSS("opacity", "1");
  for (let y = 0; y < 12_000; y += 500) { await page.evaluate((to) => scrollTo({ top: to, behavior: "instant" }), y); await page.waitForTimeout(40); }
  await expect(page.locator(".wait")).toHaveCount(0); // all of it has come in by the end
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.locator("#scene")).toHaveClass("on");
  await expect(page.locator(".wait, .come")).toHaveCount(0);
});

for (const template of ["iron", "plate", "bell", "steel", "titan", "bloom", "pulse", "rope"]) test(`the picture of ${template} opens without a problem and moves when it is tapped`, async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(`/build-your-website/${template}`);
  const picture = page.locator("#scene");
  await expect(picture).toHaveClass("on");
  await page.waitForTimeout(3000); // the opening is over, and a slow computer has let the picture rest
  const before = await picture.screenshot();
  await picture.click({ delay: 300 });
  await expect.poll(async () => (await picture.screenshot()).equals(before)).toBe(false);
  expect(problems).toEqual([]);
});
