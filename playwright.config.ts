import { defineConfig, devices } from "@playwright/test";

/** Set E2E_PORT when something else is using 3100. */
const PORT = process.env.E2E_PORT ?? "3100";
const APP = `http://localhost:${PORT}`;
const BACKEND = "http://127.0.0.1:54329";
const env = {
  NEXT_DIST_DIR: ".next-e2e",
  NEXT_PUBLIC_SUPABASE_URL: BACKEND,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fake-key",
  NEXT_PUBLIC_SITE_URL: APP,
  NEXT_PUBLIC_GYM_SITES_HOST: `localhost:${PORT}`,
  NEXT_PUBLIC_TEST_LOGIN_EMAIL: "razorpay-test@gymscribe.in",
};

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  use: { baseURL: APP, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } }],
  webServer: [
    { command: "node e2e/fake-supabase.mjs", url: `${BACKEND}/auth/v1/logout`, reuseExistingServer: false },
    { command: `npm run build && npx next start -p ${PORT}`, url: APP, env, timeout: 180_000, reuseExistingServer: false },
  ],
});
