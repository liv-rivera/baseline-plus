import { defineConfig } from "@playwright/test";

// Smoke tests against a deployed staging (Vercel preview) site.
// STAGING_URL is the deployment's address. On Vercel, preview sites sit behind
// Vercel's login; VERCEL_AUTOMATION_BYPASS_SECRET lets the tests through.
const baseURL = process.env.STAGING_URL;
if (!baseURL) throw new Error("Set STAGING_URL to the staging site's address.");
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

export default defineConfig({
  testDir: "./e2e",
  testMatch: "staging-smoke.spec.ts",
  workers: 1,
  retries: 1,
  timeout: 60_000,
  use: {
    baseURL,
    extraHTTPHeaders: bypass
      ? { "x-vercel-protection-bypass": bypass, "x-vercel-set-bypass-cookie": "true" }
      : {},
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    },
    timezoneId: "Pacific/Honolulu",
    viewport: { width: 390, height: 844 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
