import { expect, test } from "@playwright/test";

// Runs against staging after every preview deployment, using the demo account
// on the staging database (reset before each run). Never point it at production.
const demoEmail = "demo@baseline.example";
const demoPassword = process.env.BASELINE_DEMO_PASSWORD ?? "";

test.beforeAll(() => {
  if (demoPassword.length < 12) throw new Error("Set BASELINE_DEMO_PASSWORD for the staging demo account.");
});

test("public pages load", async ({ page, request }) => {
  for (const path of ["/about", "/privacy", "/privacy-guide", "/terms", "/help", "/demo"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
  }
  const metrics = await request.get("/api/metrics");
  expect(metrics.status()).toBe(401);
});

test("the demo account logs in, saves a day and a check-in, and signs out", async ({ page }) => {
  await page.goto("/log-in");
  await page.getByLabel("Email", { exact: true }).fill(demoEmail);
  await page.getByLabel("Password", { exact: true }).fill(demoPassword);
  await page.getByRole("form", { name: "Log in form" }).getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByText("Loading your records.")).toBeHidden({ timeout: 20_000 });

  // A date well before the six weeks of sample data, so the day starts empty.
  const date = "2025-06-15";
  await page.goto("/home/journal?date=" + date);
  const totals = page.locator("form").filter({ has: page.getByLabel("Steps", { exact: true }) });
  await totals.getByLabel("Steps").fill("4321");
  await totals.getByLabel("Move (kcal)").fill("250");
  await totals.getByLabel("Rest (minutes)").fill("30");
  await totals.getByLabel("Breathwork (minutes)").fill("5");
  await totals.getByRole("button", { name: "Save" }).click();
  await expect(totals.getByRole("status")).toHaveText("Saved.");

  const checkIn = page.getByRole("form", { name: "Daily check-in" });
  await checkIn.getByRole("radiogroup", { name: "Energy" }).getByRole("radio", { name: /^4:/ }).click();
  await checkIn.getByRole("button", { name: "Save check-in" }).click();
  await expect(checkIn.getByRole("status")).toHaveText("Saved.");

  await expect
    .poll(async () => {
      const exported = await (await page.request.get("/api/export")).json();
      return exported.metrics.find((m: { date: string }) => m.date === date)?.steps;
    })
    .toBe(4321);

  await page.goto("/home/settings");
  await expect(page).toHaveURL(/\/home\/settings\/account$/);
  // exact: the Account page also has "Sign out other devices".
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  expect((await page.request.get("/api/metrics")).status()).toBe(401);
});
