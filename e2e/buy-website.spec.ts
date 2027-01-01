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
type Place = "name" | "logo" | "kind" | "hours" | "place" | "shots" | "has" | "trial" | "contact" | "ready" | "look" | "photos" | "details" | "pay";
/** Goes straight to one place in the maker, the way its own buttons do. */
async function step(page: Page, place: Place) {
  await page.waitForURL(/\/website(?!\/preview)/);
  await expect(page.locator("main fieldset:enabled").first()).toBeVisible();
  await page.evaluate((hash) => { history.pushState(null, "", `#${hash}`); dispatchEvent(new Event("hashchange")); }, place);
}
/** The full editor's own row of buttons. */
const tab = (page: Page, name: string) => page.getByRole("navigation", { name: "Parts of your website" }).getByRole("button", { name }).click();
/** Playwright's recorder puts a script of its own into every frame, and the owner's small website allows none. */
const byTheRecorder = (text: string) => text.startsWith("Blocked script execution in 'about:srcdoc'");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true }).click();
const webp = (file: string) => ({ name: `${file}.webp`, mimeType: "image/webp", buffer: readFileSync(`public/build-your-website/img/${file}.webp`) });
/** Opens a closed part of the details. */
const open = (page: Page, title: string) => page.locator("summary", { hasText: title }).click();
async function buy(page: Page, slug: string) {
  await step(page, "pay");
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
  await step(page, "kind");
  await expect(page.getByRole("radio", { name: /Pulse/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Forest" })).toBeChecked();
  expect((await visitor(browser, slug)).status).toBe(404); // and this "no" must not be remembered after paying
  await buy(page, slug);
  expect(await page.evaluate(() => (window as unknown as { asked: Record<string, unknown> }).asked)).toMatchObject({ amount: 499900, description: "Your gym website" });

  const { page: seen, errors, status } = await visitor(browser, slug);
  expect(status).toBe(200);
  await expect(seen.locator(".where")).toHaveText("Bengaluru");
  await expect(seen.locator("html")).toHaveAttribute("style", /#0a7a55/);
  for (const words of ["12 Months", "₹9,600", "₹800 a month", "Our lowest price a month"]) await expect(seen.getByText(words, { exact: true }).first()).toBeAttached();
  await expect(seen.locator(".try")).toHaveCount(0);
  expect(await seen.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // The form comes to the owner, and can go to the gym's own WhatsApp too
  await seen.getByRole("link", { name: /^3 Months/ }).click();
  await expect(seen.getByText("You chose 3 Months.")).toBeVisible();
  await seen.getByLabel("Your name").fill("Rahul");
  await seen.getByLabel("Your mobile number").fill("+91 98765 43210");
  await seen.getByLabel("Message, if you want").fill("Can I come tomorrow?");
  await seen.getByRole("button", { name: "Send", exact: true }).click();
  await expect(seen.getByText("Iron Temple Fitness will contact you on 98765 43210.")).toBeVisible();
  await seen.context().route("https://wa.me/**", (route) => route.fulfill({ body: "ok" }));
  const [chat] = await Promise.all([seen.context().waitForEvent("page"), seen.getByRole("link", { name: "Also send on WhatsApp" }).click()]);
  await chat.waitForURL(/wa\.me/);
  expect(decodeURIComponent(chat.url())).toBe("https://wa.me/919000000000?text=Hi! I’m Rahul. I want to ask about fees and joining. I’m looking at the 3 Months plan. Can I come tomorrow?");
  expect(errors).toEqual([]);
  // No other page of GymScribe can be opened under a gym's name
  await seen.goto(`${siteAt(slug)}login`);
  await expect(seen.locator(".where")).toHaveText("Bengaluru");
});

test("easy questions, one at a time, make the website, which changes while they answer", async ({ page, browser }) => {
  test.slow();
  const slug = `gym-${id()}`, problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => m.type() === "error" && !byTheRecorder(m.text()) && problems.push(m.text()));
  await page.setViewportSize({ width: 375, height: 760 });
  await signIn(page, `year-ask-${id()}@example.com`, "/website");
  await page.getByRole("button", { name: "Make my website" }).click();
  const small = page.frameLocator('iframe[title="Your website, on a phone"]');
  await expect(page.getByText("Step 1 of 10")).toBeVisible();
  await expect(page.getByLabel("Gym name")).toHaveValue("Iron Temple Fitness");
  await expect(small.getByRole("heading", { level: 1 })).toHaveText("Iron Temple Fitness"); // known already, with the prices
  await expect(small.locator("#plans")).toContainText("₹9,600");
  await next(page);
  await expect(page.getByRole("button", { name: "You said: Iron Temple Fitness" })).toBeVisible(); // their answer is said back
  await page.getByLabel("Add your logo").first().setInputFiles(webp("iron-2"));
  await expect(small.locator(".logo")).toBeAttached();
  await next(page);
  await page.getByRole("button", { name: /^Fitness gym/ }).click();
  await page.getByRole("radio", { name: "Pulse" }).check();
  await expect(small.locator('link[href$="/pulse/pulse.css"]')).toBeAttached();
  await next(page);

  await page.getByRole("button", { name: "6 am to 10 pm" }).click();
  await page.getByLabel(/type your own time/).fill("5 am to 11 am, 4 pm to 10 pm");
  await page.getByRole("button", { name: /^Morning only/ }).click();
  await expect(small.locator(".times")).toContainText("6 am to 12 pm");
  await page.locator('iframe[title="Your website, on a phone"]').evaluate((frame) => frame.scrollIntoView({ block: "center" })); // only the page around it
  await expect(small.locator(".times")).toBeInViewport(); // the preview moves to what is being asked
  await page.getByLabel(/own Sunday time/).fill("7 am to 11 am");
  await expect(small.locator(".times")).toContainText("7 am to 11 am");
  await page.screenshot({ path: "test-results/screens/maker-hours-375.png", fullPage: true });
  await page.getByRole("button", { name: "Closed", exact: true }).click();
  await page.getByLabel(/ladies only time/).fill("11 am to 1 pm");
  for (const words of ["5 am to 11 am, 4 pm to 10 pm", "Closed", "11 am to 1 pm"]) await expect(small.locator(".times")).toContainText(words);
  await next(page);

  await expect(page.getByRole("textbox", { name: /^Address/ })).toHaveValue("42 Example Street"); // known already
  await page.getByLabel(/What is near it/).fill("Opposite SBI bank");
  await expect(small.locator(".landmark")).toHaveText("Opposite SBI bank");
  await next(page);

  // Twenty at once. One that is broken doesn't stop the others, and a 21st doesn't fit.
  await page.getByLabel("Choose photos").setInputFiles([...Array.from({ length: 4 }, () => webp("iron-2")), { name: "bad.jpg", mimeType: "image/jpeg", buffer: Buffer.from("x") }]);
  await expect(page.getByText("1 of 5 photos didn't upload.")).toBeVisible();
  await expect(page.getByText("4 of 20 gym photos added").first()).toBeVisible();
  await page.getByLabel("Choose photos").setInputFiles(Array.from({ length: 17 }, () => webp("iron-3")));
  await expect(page.getByText("20 of 20 gym photos added").first()).toBeVisible({ timeout: 20_000 }); // three at a time
  await expect(page.getByLabel("Choose photos")).toHaveCount(0);
  await expect(small.locator("#photos img")).toHaveCount(20);
  // Each has its own name, which is the time it was sent, and they stay in the order they were chosen
  const names = await small.locator("#photos img").evaluateAll((all) => all.map((img) => Number(img.getAttribute("src")!.match(/photo_(\d+)/)![1])));
  expect(names).toEqual([...new Set(names)].sort((a, b) => a - b));
  await expect(small.locator(".pic img")).toHaveAttribute("src", /pulse-hero/); // the template's own, whatever they add
  await next(page);

  for (const one of ["Parking", "AC", "Wi-Fi"]) await page.getByRole("button", { name: one, exact: true }).click();
  await page.getByRole("button", { name: "Wi-Fi", exact: true }).click();
  await expect(small.locator(".has li")).toHaveText(["AC", "Parking"]);
  await next(page);

  for (const answer of [/^Yes, one free day/, /^No/]) await expect(page.getByRole("button", { name: answer })).toHaveAttribute("aria-pressed", "false"); // nothing is answered for them
  await page.getByRole("button", { name: /^Yes, one free day/ }).click();
  await expect(small.locator(".hello .btn")).toHaveText("Book a free trial");
  await next(page);

  await page.screenshot({ path: "test-results/screens/maker-contact-375.png", fullPage: true });
  const way = (name: RegExp) => page.getByRole("group", { name: "How people contact you" }).getByRole("button", { name });
  for (const one of [/^WhatsApp/, /^Phone call/, /^A form/]) await expect(way(one)).toHaveAttribute("aria-pressed", "true");
  for (const one of [/^WhatsApp/, /^Phone call/, /^A form/]) await way(one).click();
  await expect(page.getByText("Keep at least one")).toBeVisible();
  await expect(way(/^A form/)).toHaveAttribute("aria-pressed", "true");
  await expect(small.locator(".reach a")).toHaveText(["Message"]);
  await way(/^Phone call/).click();
  await expect(small.locator(".reach a")).toHaveText(["Call", "Message"]);
  await next(page);

  await expect(page.getByRole("heading", { name: "Your website is ready" })).toBeVisible();
  // The list takes them straight to the card
  await page.getByRole("button", { name: /^Trainers/ }).click();
  await expect(page.getByRole("button", { name: "Add a trainer" })).toBeInViewport();
  await page.getByRole("button", { name: "Add a trainer" }).click();
  await page.locator('[name="Trainer-0-a"]').fill("Ravi");
  await page.getByLabel("What they teach").fill("Strength");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(small.getByText("Ravi", { exact: true })).toBeAttached();
  await page.getByRole("button", { name: "Put it live" }).click();
  await buy(page, slug);

  // Visitors get the template's 3D picture at the top, and the gym's photos below it
  const context = await browser.newContext({ viewport: { width: 390, height: 800 } }), seen = await context.newPage();
  const scripts: string[] = [];
  seen.on("request", (r) => r.resourceType() === "script" && scripts.push(new URL(r.url()).pathname));
  seen.on("pageerror", (e) => problems.push(e.message));
  await noMap(seen);
  await seen.goto(siteAt(slug));
  await expect(seen.locator(".pic img")).toHaveAttribute("src", /pulse-hero/);
  await expect(seen.locator(".quick [data-hours]")).toHaveText(/^(Open|Closed)/);
  await expect(seen.getByRole("navigation", { name: "Contact" }).getByRole("link")).toHaveText(["Call", "Message"]);
  await expect(seen.locator('a[href*="wa.me"]')).toHaveCount(0); // not chosen, so nowhere on the page
  // Eight photos first, and the other twelve when asked for
  await expect(seen.locator("#photos img:visible")).toHaveCount(8);
  await seen.screenshot({ path: "test-results/screens/website-20-photos.png", fullPage: true });
  await seen.getByText("See 12 more photos").click();
  await expect(seen.locator("#photos img:visible")).toHaveCount(20);
  expect(scripts.some((one) => one.endsWith("/pulse.js"))).toBe(true);
  expect(problems).toEqual([]);
});

test("an owner makes the website, sees it, and only then pays for exactly that", async ({ page, browser }) => {
  test.slow(); // four 3D pages, drawn without a graphics card
  const slug = `gym-${id()}`, errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => { errors.push(d.type()); void d.accept(); });
  await signIn(page, `year-make-${id()}@example.com`, "/website?template=rope&color=1");
  await step(page, "look");
  await page.getByRole("radio", { name: /Titan/ }).check();
  await tab(page, "Photos");
  await page.locator("#add-photos").setInputFiles([1, 2].map((n) => ({ name: `${n}.webp`, mimeType: "image/webp", buffer: readFileSync(`public/build-your-website/img/iron-${n}.webp`) })));
  await expect(page.getByRole("img", { name: "Photo 2" })).toBeVisible();
  const second = await page.getByRole("img", { name: "Photo 2" }).getAttribute("src");
  await page.getByRole("button", { name: "Move photo 2 earlier" }).click();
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
  await tab(page, "Gym details");
  await expect(page.getByLabel("What they teach")).toBeFocused();
  await page.getByLabel("What they teach").fill("Strength");
  await page.getByLabel("Add a photo of Ravi").setInputFiles({ name: "r.webp", mimeType: "image/webp", buffer: readFileSync("public/build-your-website/img/iron-3.webp") });
  await expect(page.getByRole("img", { name: "Photo of Ravi" })).toBeVisible();
  await tab(page, "Gym details");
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
  await expect(page.getByRole("heading", { name: "When are you open?" })).toBeVisible(); // the first question left empty
  await step(page, "look");
  await expect(page.getByRole("radio", { name: /Titan/ })).toBeChecked();
  await tab(page, "Photos");
  await expect(page.locator('[name="Trainer-0-a"]')).toHaveValue("Ravi");
  await page.goBack();
  await expect(page.getByRole("radio", { name: /Titan/ })).toBeVisible();
  await tab(page, "Gym details");

  // A link that can't work is explained before they go to look
  await page.getByRole("textbox", { name: /Google Maps link/ }).fill("https://evil.example/map");
  await page.getByRole("button", { name: "See my website" }).click();
  await expect(page.getByText("Use a Google Maps link.")).toBeVisible();
  await page.getByRole("textbox", { name: /Google Maps link/ }).fill("");
  await page.getByRole("button", { name: "See my website" }).click();
  await expect(page.getByText("Heavy iron in Kondapur.")).toBeVisible();
  await expect(page.locator(".pic img")).toHaveAttribute("src", /titan-hero/, { timeout: 15_000 });
  await expect(page.locator("#photos img")).toHaveCount(2);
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
  await page.getByRole("button", { name: /^Free trial and offer/ }).click(); // the list opens the right card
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
  await tab(page, "Gym details");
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
  await tab(page, "Photos");
  await page.locator("#add-photos").setInputFiles([photo("a.webp"), photo("b.webp")]);
  await expect(page.getByRole("img", { name: "Photo 2" })).toBeVisible();
  await page.getByRole("button", { name: "Remove photo 1" }).click();
  await tab(page, "Gym details");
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
  await expect(seen.locator("#photos img")).toHaveCount(1); // the other was removed
  await expect.poll(() => seen.locator(".pic img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(300);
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

test("the first question is the gym's name, and it can be changed later too", async ({ page }) => {
  await signIn(page, `year-name-${id()}@example.com`, "/website");
  await page.getByRole("button", { name: "Make my website" }).click();
  const small = page.frameLocator('iframe[title="Your website, on a phone"]');
  const name = page.getByLabel("Gym name");
  await expect(name).toBeInViewport();
  await name.fill(" ");
  await next(page);
  await expect(page.getByText("Enter the gym name.")).toBeVisible();
  await name.fill("Shakti <b> Gym");
  await expect(small.getByRole("heading", { level: 1 })).toHaveText("Shakti <b> Gym"); // while they type
  await name.press("Enter");
  await expect(page.getByRole("heading", { name: "Do you have a logo?" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A website for Shakti <b> Gym"); // saved
  await step(page, "pay");
  await expect(page.getByLabel("Pick a name people can remember")).toHaveValue("shaktibgym");

  await step(page, "ready");
  await page.getByRole("button", { name: "Change gym name" }).click();
  await page.getByLabel("Gym name").fill("Shakti Gym");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(small.getByRole("heading", { level: 1 })).toHaveText("Shakti Gym");
  await page.goto("/settings");
  await expect(page.getByLabel("Gym name")).toHaveValue("Shakti Gym");
});

test("an address that is taken is explained before any payment", async ({ page, browser }) => {
  const slug = `gym-${id()}`;
  await signIn(page, `year-one-${id()}@example.com`, "/website?template=iron");
  await buy(page, slug);
  const other = await (await browser.newContext()).newPage();
  await signIn(other, `year-two-${id()}@example.com`, "/website?template=iron");
  await step(other, "pay");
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
  await step(page, "ready");
  await page.getByRole("button", { name: "See my website" }).click();
  await expect(page.locator(".top .name")).toHaveText("Shakti Studio");
  await expect(page.locator("html")).toHaveAttribute("data-site", /"template":"bloom"/);
  await expect(page.getByText("Only you can see this page.")).toBeAttached();
  await page.getByRole("link", { name: "Get it live, ₹8,999 with 12 months" }).click();
  await expect(page.getByLabel("Pick a name people can remember")).toHaveValue("shaktistudio");
});

test("a gym a month into 3 months buys only the website, and sees when it would go off", async ({ page, browser }) => {
  const slug = `gym-${id()}`;
  await signIn(page, `three-${id()}@example.com`, "/website?template=iron");
  await step(page, "pay");
  await expect(page.getByText("for 7 days after the plan ends")).toBeVisible();
  await expect(page.getByText("GymScribe, 12 months")).toHaveCount(0);
  await expect(page.getByText("₹8,999")).toHaveCount(0);
  await buy(page, slug);
  expect(await page.evaluate(() => (window as unknown as { asked: Record<string, unknown> }).asked)).toMatchObject({ amount: 499900 });
  await expect(page.getByText(/^Your GymScribe plan ends on .+ your website goes off on /)).toBeVisible();
  expect((await visitor(browser, slug)).status).toBe(200);
});

test("a gym on the free trial pays for 12 months and the website together", async ({ page, browser }) => {
  const slug = `gym-${id()}`;
  await signIn(page, `short-${id()}@example.com`, "/dashboard");
  await expect(page.getByRole("heading", { name: "Ending in the next 7 days" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Your website" })).toHaveCount(0); // Home doesn't advertise it
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Website" }).click();
  await page.getByRole("button", { name: "Make my website" }).first().click();
  await step(page, "pay");
  await expect(page.getByText("Added after the 25 days you have left")).toBeVisible();
  await expect(page.getByRole("link", { name: "choose 3 or 6 months" })).toHaveAttribute("href", "/settings/billing");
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
  page.on("console", (m) => m.type() === "error" && !byTheRecorder(m.text()) && problems.push(m.text()));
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
  await next(page); // the name is right already
  await page.getByRole("button", { name: "Skip for now" }).click(); // no logo
  await page.getByRole("button", { name: /^Women’s gym/ }).click();
  await next(page);
  await page.getByRole("button", { name: "Open 24 hours" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "What kind of gym is it?" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Do you have a logo?" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "What is your gym’s name?" })).toBeVisible();
  await page.goBack();
  await expect(why).toBeVisible();
  await page.getByRole("button", { name: "Continue my website" }).first().click();
  await expect(page.getByRole("heading", { name: "Add photos of your gym" })).toBeVisible(); // goes on where they stopped
  await step(page, "kind");
  await expect(page.getByRole("button", { name: /^Women’s gym/ })).toHaveAttribute("aria-pressed", "true"); // what was chosen is still there
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Members" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Members" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("button", { name: /^Women’s gym/ })).toHaveAttribute("aria-pressed", "true");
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
  page.on("console", (m) => m.type() === "error" && !byTheRecorder(m.text()) && problems.push(m.text()));
  await signIn(page, `year-fit-${id()}@example.com`, "/website?template=iron");
  const fits = async (name: string) => {
    for (const width of [320, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} at ${width}`).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `test-results/screens/${name}-${width}.png`, fullPage: true });
    }
  };
  for (const [place, shows] of [["name", "What is your gym’s name?"], ["kind", "What kind of gym is it?"], ["hours", "When are you open?"], ["logo", "Do you have a logo?"], ["place", "Where is your gym?"], ["shots", "Add photos of your gym"], ["contact", "How can people contact you?"], ["has", "What does your gym have?"], ["trial", "Can new people try one day free?"], ["ready", "Your website is ready"], ["look", "Look"], ["photos", "Where your photos go"], ["details", "Gym details"], ["pay", ""]] as [Place, string][]) {
    await step(page, place);
    if (shows) await expect(page.getByText(shows, { exact: true }).first()).toBeVisible();
    await fits(`website-${place}`);
  }
  await buy(page, `gym-${id()}`);
  await tab(page, "Photos");
  await page.getByRole("button", { name: "Add a trainer" }).click();
  await fits("website-edit");
  expect(problems).toEqual([]);
});
