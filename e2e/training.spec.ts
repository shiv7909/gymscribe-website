import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { formatDate, todayInIndia } from "../src/lib/format";
import { DAYS, dayIndex, endOf } from "../src/lib/training";

async function signIn(page: Page, kind = "owner") {
  await page.goto("/login");
  await page.getByLabel("Email").fill(`${kind}-${randomUUID()}@example.com`);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");
}
const main = (page: Page) => page.getByRole("main");
const today = todayInIndia();
const weekday = DAYS[dayIndex(today)];

test("an owner makes a training plan for a member, marks today, changes one week and stops it", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 375, height: 760 });
  await signIn(page, "notraining");
  await main(page).getByRole("link", { name: /Personal training/ }).click();
  await expect(main(page).getByText("No training plans yet")).toBeVisible();

  // From the member's own page
  await page.goto("/members?q=Asha");
  await main(page).getByRole("link", { name: "Asha Pillai" }).filter({ visible: true }).first().click();
  await main(page).getByRole("link", { name: "New training plan" }).click();
  await expect(page.getByLabel("Member", { exact: true })).toHaveValue(/.{36}/);

  await page.getByLabel(/^Start from/).selectOption("weight-loss");
  await expect(page.getByLabel("Plan name")).toHaveValue("Weight loss");
  await expect(page.getByRole("button", { name: /^Monday/ })).toContainText("Cardio and legs, 4 exercises");
  await page.getByLabel(/^Trainer/).fill("Coach Meena");
  await page.getByLabel(/^Time/).fill("06:30");
  await page.getByLabel("Start date").fill(today);
  await page.getByLabel("How many weeks").fill("4");
  await expect(page.getByText(`Ends on Sunday, ${formatDate(endOf(today, 4))}.`)).toBeVisible();

  // Today gets its own workout. Enter moves on and never saves half a plan.
  const day = page.getByRole("button", { name: new RegExp(`^${weekday}`) });
  if ((await day.getAttribute("aria-expanded")) === "false") await day.click();
  await page.getByLabel(new RegExp(`^${weekday} workout`)).fill("Skipping day");
  while (await page.getByRole("button", { name: /^Remove/ }).count()) await page.getByRole("button", { name: /^Remove/ }).first().click();
  await page.getByRole("button", { name: "Add exercise" }).click();
  await expect(page.getByLabel(`${weekday} exercise 1`, { exact: true })).toBeFocused();
  await page.keyboard.type("Skipping");
  await page.keyboard.press("Enter");
  await page.keyboard.type("3x50");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel(`${weekday} exercise 2`, { exact: true })).toBeFocused();

  // Another ready plan would throw that away, so it asks first
  await page.getByLabel(/^Start from/).selectOption("beginner");
  await page.getByRole("button", { name: "Keep mine" }).click();
  await expect(page.getByLabel("Plan name")).toHaveValue("Weight loss");
  await page.getByRole("button", { name: "Save plan" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Asha Pillai" })).toBeVisible();
  await expect(page.getByRole("heading", { name: `${weekday}: Skipping day` })).toBeVisible();
  await expect(main(page).getByText("3 × 50")).toBeVisible();
  await expect(main(page).getByText("Weight loss, Coach Meena, 6:30 am")).toBeVisible();

  const done = page.getByRole("button", { name: "Done" });
  await done.click();
  await expect(done).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: `${weekday}, today: Skipping day, done` })).toBeVisible();
  await page.getByRole("button", { name: "Missed" }).click();
  await expect(page.getByRole("link", { name: `${weekday}, today: Skipping day, missed` })).toBeVisible();
  await page.getByRole("button", { name: "Missed" }).click();
  await expect(page.getByRole("link", { name: `${weekday}, today: Skipping day, not marked` })).toBeVisible();

  // Only week 3 is different
  await page.getByRole("link", { name: "Week after" }).click();
  await page.getByRole("link", { name: "Week after" }).click();
  await expect(page.getByRole("heading", { name: "Week 3 of 4" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Done" })).toHaveCount(0);
  await page.getByRole("link", { name: "Change only week 3" }).click();
  await page.getByLabel(/^Monday workout/).fill("Heavy legs");
  await page.getByRole("button", { name: "Save week 3" }).click();
  await expect(page.getByText("This week is different")).toBeVisible();
  await expect(page.getByRole("link", { name: "Monday: Heavy legs, coming" })).toBeVisible();
  await page.getByRole("link", { name: "Week after" }).click();
  await expect(page.getByText("This week is different")).toHaveCount(0);
  await page.getByRole("link", { name: "Week before" }).click();
  await page.getByRole("link", { name: "Change only week 3" }).click();
  await page.getByLabel(/Make it the same as the others/).check();
  await page.getByRole("button", { name: "Save week 3" }).click();
  await expect(page.getByRole("heading", { name: "Week 3 of 4" })).toBeVisible();
  await expect(page.getByText("This week is different")).toHaveCount(0);

  await page.getByRole("link", { name: "Change plan" }).click();
  await page.getByLabel("How many weeks").fill("6");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "Week 1 of 6" })).toBeVisible();

  await page.getByRole("link", { name: "Stop plan" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Stop plan" }).click();
  await expect(main(page).getByText("Stopped", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "New plan" })).toBeVisible();
});

test("today's list, members in training and finished plans", async ({ page }) => {
  await signIn(page);
  await expect(main(page).getByRole("link", { name: /Personal training/ })).toContainText("3 sessions today, 0 done");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Training" }).click();
  await expect(main(page).getByText("Members don't get any message.")).toBeVisible();
  const rahul = main(page).getByRole("group", { name: /Rahul Sharma/ });
  await rahul.getByRole("button", { name: "Done" }).click();
  await expect(rahul.getByRole("button", { name: "Done" })).toHaveAttribute("aria-pressed", "true");
  await expect(main(page).getByText("Muscle gain, week 2 of 8")).toBeVisible();
  await expect(main(page).getByText(/^Ends (in|today)/)).toBeVisible();

  // The same plan for the next member
  await main(page).getByRole("link", { name: "New plan for Sneha Iyer" }).click();
  await page.getByLabel(/^Start from/).selectOption({ label: "Rahul Sharma: Muscle gain" });
  await expect(page.getByLabel("Plan name")).toHaveValue("Muscle gain");
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sneha Iyer" })).toBeVisible();
  await page.getByRole("link", { name: "Personal training" }).filter({ visible: true }).first().click();
  await expect(main(page).getByText("Finished in the last 30 days")).toHaveCount(0);

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Home" }).click();
  await expect(main(page).getByRole("link", { name: /Personal training/ })).toContainText("1 done");
});

test("an empty week, a second plan and an ended GymScribe plan are stopped with a clear reason", async ({ page }) => {
  await signIn(page);
  await page.goto("/training/edit");
  await page.getByLabel("Member", { exact: true }).selectOption({ index: 1 });
  await page.getByLabel("Plan name").fill("Nothing");
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(page.getByText("Fill in at least one training day.")).toBeVisible();
  await expect(page.getByLabel("Member", { exact: true }).getByRole("option", { name: /Rahul Sharma/ })).toHaveCount(0);

  await page.goto("/training");
  const plan = await main(page).getByRole("link", { name: "Rahul Sharma" }).first().getAttribute("href");
  await page.goto(plan!);
  const member = (await page.getByRole("link", { name: "Open member" }).getAttribute("href"))!.split("/").pop();
  await page.goto(`/training/edit?member=${member}`);
  await expect(page.getByRole("heading", { name: "This member already has a training plan" })).toBeVisible();
  await page.goto(`/training/plan?id=${randomUUID()}`);
  await expect(page.getByRole("heading", { name: "This training plan isn't here" })).toBeVisible();

  await page.context().clearCookies();
  await signIn(page, "expired");
  await page.goto("/training");
  await expect(main(page).getByRole("button", { name: "New training plan" })).toBeDisabled();
  await expect(main(page).getByRole("button", { name: "Done" }).first()).toBeDisabled();
  await page.goto("/training/edit");
  await expect(page.getByRole("heading", { name: "Your GymScribe plan has ended" })).toBeVisible();
});

test("training pages fit every screen and load cleanly", async ({ page }) => {
  test.slow();
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  await signIn(page);
  await page.goto("/training");
  const plan = (await main(page).getByRole("link", { name: "Rahul Sharma" }).first().getAttribute("href"))!;
  for (const path of ["/training", plan, `${plan}&dialog=stop`, "/training/edit", plan.replace("plan?", "edit?"), "/dashboard"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    for (const width of [320, 375, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(page.locator("h1:visible")).toHaveCount(1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (overflow > 0) problems.push(`${path} at ${width}: ${overflow}px too wide`);
      await page.screenshot({ path: `test-results/screens/training-${path.split("?")[0].replace(/\W+/g, "")}${path.includes("dialog") ? "-stop" : path.includes("edit?") ? "-change" : ""}-${width}.png`, fullPage: width !== 1280 });
    }
  }
  expect(problems).toEqual([]);
});
