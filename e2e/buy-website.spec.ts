import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";

const id = () => randomUUID().slice(0, 8);
const siteAt = (slug: string) => `http://${slug}.localhost:${process.env.E2E_PORT ?? 3100}/`;

/** The map is Google's own page. Tests don't ask Google for it. */
const noMap = (page: Page) => page.route("https://www.google.com/maps**", (route) => route.fulfill({ contentType: "text/html", body: "map" }));

async function signIn(page: Page, email: string, to: string) {
  await page.route("https://checkout.razorpay.com/v1/checkout.js", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.Razorpay = function (o) { window.asked = { ...o, handler: undefined, modal: undefined }; this.open = () => setTimeout(() => o.handler({}), 200); };`,
    }),
  );
  await noMap(page);
  await page.goto(to);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
}
/** Goes to a step, from the row at the top of the page. */
const step = (page: Page, name: string | RegExp) => page.getByRole("navigation", { name: /Steps|Parts of your website/ }).getByRole("button", { name }).click();
/** Opens a closed part of the details. */
const open = (page: Page, title: string) => page.locator("summary", { hasText: title }).click();
async function buy(page: Page, slug: string) {
  await step(page, "Pay");
  await page.getByLabel("Pick a name people can remember").fill(slug);
  await page.getByRole("button", { name: "Pay ₹4,999 for your website" }).click();
  await expect(page.getByRole("link", { name: /Open website/ })).toBeVisible({ timeout: 15_000 });
}
/** A visitor on their own phone, never signed in. */
async function visitor(browser: Browser, slug: string, width = 390) {
  const page = await (await browser.newContext({ viewport: { width, height: 800 } })).newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await noMap(page);
  const answer = await page.goto(siteAt(slug));
  return { page, errors, status: answer!.status() };
}

test("choose, pay, and the website is live at once with the gym's own plans", async ({ page, browser }) => {
  const slug = `gym-${id()}`;
  await signIn(page, `year-site-${id()}@example.com`, "/website?template=pulse&color=2");
  await expect(page.getByRole("radio", { name: /Pulse/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Forest" })).toBeChecked();
  expect((await visitor(browser, slug)).status).toBe(404); // and this "no" must not be remembered after paying
  await buy(page, slug);
  expect(await page.evaluate(() => (window as unknown as { asked: Record<string, unknown> }).asked)).toMatchObject({ amount: 499900, description: "Your gym website" });

  const { page: seen, errors, status } = await visitor(browser, slug);
  expect(status).toBe(200);
  await expect(seen.locator(".where")).toHaveText("Iron Temple Fitness, Bengaluru");
  await expect(seen.locator("html")).toHaveAttribute("style", /#0a7a55/);
  for (const words of ["12 Months", "₹9,600", "₹800 a month. Our lowest price."]) await expect(seen.getByText(words, { exact: true }).first()).toBeAttached();
  await expect(seen.locator(".try")).toHaveCount(0);
  expect(await seen.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // The trial form opens the gym's own WhatsApp
  await seen.getByRole("button", { name: "Choose 3 Months" }).click();
  await seen.getByLabel("Your name").fill("Rahul");
  await seen.context().route("https://wa.me/**", (route) => route.fulfill({ body: "ok" }));
  const [chat] = await Promise.all([seen.context().waitForEvent("page"), seen.getByRole("button", { name: "Send on WhatsApp" }).click()]);
  await chat.waitForURL(/wa\.me/);
  expect(decodeURIComponent(chat.url())).toBe("https://wa.me/919000000000?text=Hi! I’m Rahul. I’d like to visit tomorrow morning. I’m looking at the 3 Months plan.");
  expect(errors).toEqual([]);
  // No other page of GymScribe can be opened under a gym's name
  await seen.goto(`${siteAt(slug)}login`);
  await expect(seen.locator(".where")).toHaveText("Iron Temple Fitness, Bengaluru");
});

test("an owner makes the website, sees it, and only then pays for exactly that", async ({ page, browser }) => {
  test.slow(); // four 3D pages, drawn without a graphics card
  const slug = `gym-${id()}`, errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => { errors.push(d.type()); void d.accept(); });
  await signIn(page, `year-make-${id()}@example.com`, "/website?template=rope&color=1");
  await page.getByRole("radio", { name: /Titan/ }).check();
  await page.getByRole("button", { name: "Next: Photos" }).click();
  await page.locator("#add-photos").setInputFiles([1, 2].map((n) => ({ name: `${n}.webp`, mimeType: "image/webp", buffer: readFileSync(`public/build-your-website/img/iron-${n}.webp`) })));
  await expect(page.getByRole("img", { name: "Photo 2" })).toBeVisible();
  // Each photo has a place with a name, and any of them can be made the main one
  await expect(page.getByText("Add 1 more to fill these places.")).toBeVisible();
  const second = await page.getByRole("img", { name: "Photo 2" }).getAttribute("src");
  await page.getByRole("button", { name: "Make photo 2 the main photo" }).click();
  await expect(page.getByRole("img", { name: "Photo 1" })).toHaveAttribute("src", second!);
  await page.getByLabel("Add your logo").setInputFiles({ name: "l.webp", mimeType: "image/webp", buffer: readFileSync("public/build-your-website/img/iron-2.webp") });
  await expect(page.getByRole("img", { name: "Your logo" })).toBeVisible();
  // Before and after photos go in together and need no names. A trophy can be only words.
  await page.getByLabel("Add many photos").first().setInputFiles([1, 2, 3].map((n) => ({ name: `r${n}.webp`, mimeType: "image/webp", buffer: readFileSync(`public/build-your-website/img/pulse-${n}.webp`) })));
  await expect(page.getByRole("img", { name: "Photo of result 3" })).toBeVisible();
  await page.getByRole("button", { name: "Add an achievement" }).click();
  await page.getByLabel("What was won").fill("Mr. Telangana 2024");
  // Words typed while a photo is still going up stay
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route("**/storage/v1/object/gym_websites/**", async (route) => { await held; await route.continue(); });
  await page.getByLabel("Add a photo of the owner").setInputFiles({ name: "o.webp", mimeType: "image/webp", buffer: readFileSync("public/build-your-website/img/titan-1.webp") });
  await expect(page.getByText("Uploading…")).toBeVisible();
  await page.getByLabel("Message to new members").fill("Ask me anything.");
  await page.getByLabel("Owner's name").fill("Raghav Reddy");
  release();
  await expect(page.getByRole("img", { name: "Photo of the owner" })).toBeVisible();
  await page.unroute("**/storage/v1/object/gym_websites/**");
  await expect(page.getByLabel("Owner's name")).toHaveValue("Raghav Reddy");
  await page.getByRole("button", { name: "Add a trainer" }).click();
  await page.locator('[name="Trainer-0-a"]').fill("Ravi");
  // A half-filled trainer is pointed at, not left behind
  await page.getByRole("button", { name: "Next: Gym details" }).click();
  await expect(page.getByLabel("What they teach")).toBeFocused();
  await page.getByLabel("What they teach").fill("Strength");
  await page.getByLabel("Add a photo of Ravi").setInputFiles({ name: "r.webp", mimeType: "image/webp", buffer: readFileSync("public/build-your-website/img/iron-3.webp") });
  await expect(page.getByRole("img", { name: "Photo of Ravi" })).toBeVisible();
  await page.getByRole("button", { name: "Next: Gym details" }).click();
  await open(page, "First words and offer");
  await page.getByLabel("One or two lines about your gym").fill("Heavy iron in Kondapur.");
  await open(page, "Facilities and machines");
  await open(page, "Prices");
  for (const one of ["AC", "Parking"]) await page.getByRole("checkbox", { name: one, exact: true }).check();
  await page.getByLabel("Machines and weights").fill("Dumbbells up to 50 kg\n8 treadmills");
  await page.getByLabel("Anything else your gym has").fill("Sauna");
  await page.getByLabel("All plans include").fill("Zumba, Stretching");
  for (const part of ["Supplements", "Gym rules"]) await open(page, part);
  await page.getByLabel("What you sell").fill("Whey protein");
  await page.getByLabel("Your rules").fill("Bring a towel");
  await page.getByLabel("Joining fee").fill("₹500, only once");
  await page.getByLabel("Ladies only time").fill("11 am to 3 pm");
  await page.getByLabel("Who can join").selectOption("Men and women");
  await page.getByLabel("Offer now").fill("Pay for 3 months, get 1 free");
  await page.getByLabel("Last day of the offer").fill("2099-01-31");
  // It saves by itself, so a closed phone loses nothing, and the first look from the link doesn't come back
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.goto("/website");
  await page.getByRole("button", { name: "Continue my website" }).first().click();
  await expect(page.getByRole("radio", { name: /Titan/ })).toBeChecked();
  await step(page, "Photos");
  await expect(page.locator('[name="Trainer-0-a"]')).toHaveValue("Ravi");
  await page.goBack();
  await expect(page.getByRole("radio", { name: /Titan/ })).toBeVisible();
  await step(page, "Gym details");

  // A link that can't work is explained before they go to look
  await page.getByRole("textbox", { name: /Google Maps link/ }).fill("https://evil.example/map");
  await page.getByRole("button", { name: "See my website" }).click();
  await expect(page.getByText("Use a Google Maps link.")).toBeVisible();
  await page.getByRole("textbox", { name: /Google Maps link/ }).fill("");
  await page.getByRole("button", { name: "See my website" }).click();
  await expect(page.getByText("Heavy iron in Kondapur.")).toBeVisible();
  await expect(page.locator("#photos img")).toHaveCount(2, { timeout: 15_000 });
  await expect(page.getByText("Ravi", { exact: true })).toBeAttached();
  await expect(page.locator(".face")).toHaveCount(1);
  await expect(page.locator("#results img")).toHaveCount(3);
  await expect(page.locator("iframe.map")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Ask on WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/919000000000\?text=/);
  for (const words of ["Raghav Reddy", "Ask me anything.", "Mr. Telangana 2024", "Sauna", "Stretching", "Whey protein", "Bring a towel", "Parking", "8 treadmills", "₹500, only once", "11 am to 3 pm", "Men and women", "Pay for 3 months, get 1 free"]) await expect(page.getByText(words, { exact: true })).toBeAttached();
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => document.documentElement.scrollWidth > innerWidth && e.getBoundingClientRect().right > innerWidth + 1).map((e) => `${e.tagName}.${e.className}`))).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    await page.screenshot({ path: `test-results/screens/website-preview-${width}.png`, fullPage: true });
  }
  expect((await visitor(browser, slug)).status).toBe(404);

  await page.getByRole("link", { name: "Change it" }).click();
  await open(page, "First words and offer");
  await page.getByLabel("One or two lines about your gym").fill("Heavier iron in Kondapur.");
  await page.getByRole("button", { name: "See my website" }).click();
  await expect(page.getByText("Heavier iron in Kondapur.")).toBeVisible();
  await page.getByRole("link", { name: "Get it live, ₹4,999" }).click();
  await expect(page.getByRole("button", { name: "Pay ₹4,999 for your website" })).toBeInViewport();
  await buy(page, slug);
  const seen = await visitor(browser, slug);
  await expect(seen.page.getByText("Heavier iron in Kondapur.")).toBeVisible();
  await expect(seen.page.locator("#photos img")).toHaveCount(2);
  await expect(seen.page.locator(".try")).toHaveCount(0);
  expect([...errors, ...seen.errors]).toEqual([]);
  // Once it is live, a change waits for the owner to say so
  await step(page, "Gym details");
  await open(page, "First words and offer");
  await page.getByLabel("One or two lines about your gym").fill("Not yet");
  await expect(page.getByText("You have changes to save")).toBeVisible();
  await page.waitForTimeout(1800);
  await expect(page.getByText("You have changes to save")).toBeVisible();
});

test("the owner adds photos, reviews and more, and visitors see them straight away", async ({ page, browser }) => {
  test.slow(); // three 3D pages, drawn without a graphics card
  const slug = `gym-${id()}`;
  await signIn(page, `year-edit-${id()}@example.com`, "/website?template=iron");
  await buy(page, slug);
  await visitor(browser, slug); // so that an old copy exists
  const photo = (name: string) => ({ name, mimeType: "image/webp", buffer: readFileSync("public/build-your-website/img/iron-1.webp") });
  await step(page, "Photos");
  await page.locator("#add-photos").setInputFiles([photo("a.webp"), photo("b.webp")]);
  await expect(page.getByRole("img", { name: "Photo 2" })).toBeVisible();
  await page.getByRole("button", { name: "Remove photo 1" }).click();
  await step(page, "Gym details");
  for (const part of ["Reviews", "What you offer", "First words and offer"]) await open(page, part);
  await page.getByRole("button", { name: "Add a review" }).click();
  await page.getByLabel("Member's name").fill("Kiran");
  await page.getByLabel("What they said").fill("Best gym <b>ever</b>");
  await page.getByRole("button", { name: "Add a service" }).click();
  await page.locator('[name="Service-0-a"]').fill("Strength");
  await page.getByLabel("Short description").fill("Six racks.");
  await page.getByLabel("We give a free trial").check();
  await page.getByRole("textbox", { name: /Google Maps link/ }).fill("https://evil.example/map");
  await page.getByRole("button", { name: "Update website" }).click();
  await expect(page.getByText("Use a Google Maps link.")).toBeVisible();
  await page.getByRole("textbox", { name: /Google Maps link/ }).fill("https://maps.app.goo.gl/abc123");
  await page.getByRole("button", { name: "Update website" }).click();
  await expect(page.getByText("Everything is saved")).toBeVisible();

  const { page: seen, errors } = await visitor(browser, slug, 1280);
  await expect(seen.getByText("Best gym <b>ever</b>")).toBeAttached();
  await expect(seen.locator("#photos img")).toHaveCount(1);
  await seen.locator("#photos img").scrollIntoViewIfNeeded();
  await expect.poll(() => seen.locator("#photos img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(300);
  await expect(seen.getByRole("link", { name: "Get directions" })).toHaveAttribute("href", "https://maps.app.goo.gl/abc123");
  await expect(seen.getByRole("heading", { name: "Book a free trial" })).toBeAttached();
  expect(errors).toEqual([]);
  await page.reload();
  await open(page, "Reviews"); // the page comes back to the same step
  await expect(page.getByLabel("Member's name")).toHaveValue("Kiran");
});

test("the website goes off 7 days after the plan ends and comes back after renewal", async ({ page, browser, request }) => {
  const slug = `gym-${id()}`, email = `year-off-${id()}@example.com`;
  await signIn(page, email, "/website?template=iron");
  await buy(page, slug);
  const left = (days: number) => request.post("http://127.0.0.1:54329/fake/days-left", { data: { email, days } });
  await left(-3);
  await page.reload();
  await expect(page.getByText(/^Goes off on/)).toBeVisible();
  await left(-8);
  await page.reload();
  await expect(page.getByText("Switched off")).toBeVisible();
  const off = await visitor(browser, slug);
  expect(off.status).toBe(404);
  await expect(off.page.getByText("This website is switched off for now.")).toBeVisible();
  await page.goto("/settings/billing");
  await page.getByRole("button", { name: "Pay ₹1,199 for 3 Months" }).click();
  await expect(page.getByText("Paid. 3 Months added to your plan.")).toBeVisible({ timeout: 10_000 });
  expect((await visitor(browser, slug)).status).toBe(200);
});

test("an address that is taken is explained before any payment", async ({ page, browser }) => {
  const slug = `gym-${id()}`;
  await signIn(page, `year-one-${id()}@example.com`, "/website?template=iron");
  await buy(page, slug);
  const other = await (await browser.newContext()).newPage();
  await signIn(other, `year-two-${id()}@example.com`, "/website?template=iron");
  await step(other, "Pay");
  await other.getByLabel("Pick a name people can remember").fill(slug);
  await other.getByRole("button", { name: "Pay ₹4,999 for your website" }).click();
  await expect(other.getByText("Another gym has this address.")).toBeVisible();
  expect(await other.evaluate(() => "asked" in window)).toBe(false);
});

test("a new gym comes back to the website it chose, and can see it before paying", async ({ page }) => {
  await signIn(page, `new-${id()}@example.com`, "/website?template=bloom&color=1");
  await page.getByLabel("Gym name").fill("Shakti Studio");
  await page.getByLabel("Your name").fill("Asha");
  await page.getByLabel("Mobile number").fill("9000000001");
  await page.getByRole("button", { name: "Get started" }).click();
  await page.waitForURL("**/website?template=bloom&color=1");
  await expect(page.getByText("Make it and see it free.")).toBeVisible();
  await step(page, "Preview");
  await expect(page.locator(".top .name")).toHaveText("Shakti Studio");
  await expect(page.locator("html")).toHaveAttribute("data-site", /"template":"bloom"/);
  await expect(page.getByText("Only you can see this page.")).toBeAttached();
  await page.getByRole("link", { name: "Get it live, ₹8,999 with 12 months" }).click();
  await expect(page.getByLabel("Pick a name people can remember")).toHaveValue("shaktistudio");
});

test("a gym on a shorter plan pays for 12 months and the website together", async ({ page, browser }) => {
  const slug = `gym-${id()}`;
  await signIn(page, `short-${id()}@example.com`, "/dashboard");
  await expect(page.getByRole("heading", { name: "Ending in the next 7 days" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Your website" })).toHaveCount(0); // Home doesn't advertise it
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Website" }).click();
  await page.getByRole("button", { name: "Make my website" }).first().click();
  await step(page, "Pay");
  await expect(page.getByText("Added after the 25 days you have left")).toBeVisible();
  await expect(page.getByText("₹8,999", { exact: true })).toBeVisible();
  await page.goto("/website#pay");
  await page.getByLabel("Pick a name people can remember").fill(slug);
  await page.getByRole("button", { name: "Pay ₹8,999 for 12 months and your website" }).click();
  await expect(page.getByRole("link", { name: /Open website/ })).toBeVisible({ timeout: 15_000 });
  expect(await page.evaluate(() => (window as unknown as { asked: Record<string, unknown> }).asked)).toMatchObject({ amount: 899900 });
  expect((await visitor(browser, slug)).status).toBe(200);
  await page.goto("/settings/billing");
  await expect(page.getByText("390 days")).toBeVisible();
  await page.goto("/website");
  await expect(page.getByText("Live", { exact: true })).toBeVisible();
});

test("Website in the menu opens on why a gym needs one, and then the maker", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  await signIn(page, `year-why-${id()}@example.com`, "/dashboard");
  const why = page.getByRole("heading", { name: "Why your gym needs a website" });
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Website" }).click();
  await expect(why).toBeVisible();
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `at ${width}`).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/screens/website-why-${width}.png`, fullPage: true });
  }
  await page.getByRole("button", { name: "Make my website" }).last().click();
  await expect(why).toHaveCount(0);
  await page.getByRole("radio", { name: /Bloom/ }).check();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(why).toBeVisible();
  await page.getByRole("button", { name: "Continue my website" }).first().click();
  await expect(page.getByRole("radio", { name: /Bloom/ })).toBeChecked(); // what was chosen is still there
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Members" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Members" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("radio", { name: /Bloom/ })).toBeChecked();
  // On a phone it is at the top of the page
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/members");
  await page.getByRole("banner").getByRole("link", { name: "Website" }).click();
  await expect(page.getByRole("button", { name: "Continue my website" }).first()).toBeVisible();
  expect(problems).toEqual([]);
});

test("a gym without an active plan is sent to renew first", async ({ page }) => {
  await signIn(page, `expired-${id()}@example.com`, "/website?template=iron");
  await expect(page.getByRole("heading", { name: "Renew your GymScribe plan first" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Pay/ })).toHaveCount(0);
});

test("the website pages of the app fit every screen", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  await signIn(page, `year-fit-${id()}@example.com`, "/website?template=iron");
  const fits = async (name: string) => {
    for (const width of [320, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} at ${width}`).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `test-results/screens/${name}-${width}.png`, fullPage: true });
    }
  };
  await expect(page.getByRole("radio", { name: /Iron/ })).toBeVisible();
  for (const [name, file] of [["Look", "look"], ["Photos", "photos"], ["Gym details", "details"], ["Pay", "pay"]]) {
    await step(page, name);
    await fits(`website-${file}`);
  }
  await buy(page, `gym-${id()}`);
  await step(page, "Photos");
  await page.getByRole("button", { name: "Add a trainer" }).click();
  await fits("website-edit");
  expect(problems).toEqual([]);
});
