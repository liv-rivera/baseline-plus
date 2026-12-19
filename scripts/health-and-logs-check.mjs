// T088: exercise the health check and the app's error paths on a local production
// build, then read everything the server printed and fail if any of it contains
// account data: emails, passwords, session or reset tokens, email links, notes,
// metric values, secrets or the database connection string.
//
// Run with: npm run test:health-logs
// Uses a disposable in-memory PGlite database and generated fixture credentials,
// like test:local-release. Nothing outside this process is touched.
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { hashPassword } from "better-auth/crypto";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";

const DB_PORT = 35472;
const APP_PORT = 3318;
const origin = `http://localhost:${APP_PORT}`;
const databasePassword = "pg-" + randomUUID();
const db = await PGlite.create();
let databaseServer = new PGLiteSocketServer({ db, host: "127.0.0.1", port: DB_PORT });

const secrets = {
  authSecret: randomUUID() + randomUUID(),
  resendKey: "re_" + randomUUID().replaceAll("-", ""),
};
const env = {
  ...process.env,
  NODE_ENV: "production",
  DATABASE_URL: `postgresql://postgres:${databasePassword}@127.0.0.1:${DB_PORT}/postgres`,
  DATABASE_POOL_MAX: "1",
  BETTER_AUTH_URL: origin,
  NEXT_PUBLIC_APP_URL: origin,
  BETTER_AUTH_SECRET: secrets.authSecret,
  BASELINE_OWNER_EMAIL: "",
  // A real-looking Resend setup with a fake key, so the email paths run and fail
  // the way they would if Resend rejected a send.
  BASELINE_MAIL_TRANSPORT: "resend",
  RESEND_API_KEY: secrets.resendKey,
  RESEND_FROM_EMAIL: "Baseline+ <hello@example.test>",
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
};

const output = [];
let app;
const run = (command, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { env, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error("The local production build failed."))));
  });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function ready() {
  for (let attempt = 0; attempt < 90; attempt++) {
    if (app.exitCode !== null) throw new Error("The local production process stopped.");
    try {
      if ((await fetch(origin + "/api/health")).ok) return;
    } catch {}
    await sleep(1000);
  }
  throw new Error("The local production app did not become ready.");
}
const request = (route, options = {}) => fetch(origin + route, { ...options, redirect: "manual" });
const json = (route, body, cookie, extra = {}) =>
  request(route, {
    method: "POST",
    headers: { origin, "content-type": "application/json", ...(cookie && { cookie }), ...extra },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const auth = (route, body, cookie) => json("/api/auth/" + route, body, cookie);
const health = async () => {
  const response = await request("/api/health");
  return { status: response.status, body: await response.json() };
};
async function login(fixture) {
  let result;
  for (let attempt = 0; attempt < 3; attempt++) {
    result = await auth("sign-in/email", { email: fixture.email, password: fixture.password });
    if (result.status !== 429) break;
    await sleep((Math.min(60, Number(result.headers.get("retry-after")) || 10) + 1) * 1000);
  }
  assert.equal(result.status, 200, "fixture sign-in");
  return result.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
}
const step = (name) => console.log("  - " + name);

try {
  for (const migration of (await readdir("database/migrations")).sort())
    await db.exec(await readFile("database/migrations/" + migration, "utf8"));

  // Values chosen to be unique, so finding one in the logs can only mean a leak.
  const fixture = {
    id: randomUUID(),
    email: `owner-${randomUUID()}@example.test`,
    password: randomUUID(),
    steps: 48213,
    note: "SENTINEL-NOTE-" + randomUUID(),
  };
  await db.query(
    "INSERT INTO users(id,email,display_name,email_verified) VALUES($1,$2,'Log check fixture',true)",
    [fixture.id, fixture.email],
  );
  await db.query(
    "INSERT INTO user_accounts(id,account_id,provider_id,user_id,password) VALUES($1,$2,'credential',$3,$4)",
    [randomUUID(), fixture.id, fixture.id, await hashPassword(fixture.password)],
  );
  await db.query(
    "INSERT INTO daily_metrics(id,user_id,metric_date,steps,move_calories,rest_minutes,breathwork_minutes,source) VALUES($1,$2,'2026-11-01',$3,0,0,0,'manual')",
    [randomUUID(), fixture.id, fixture.steps],
  );
  await db.query(
    "INSERT INTO daily_check_ins(user_id,local_date,energy,note) VALUES($1,'2026-11-01',3,$2)",
    [fixture.id, fixture.note],
  );

  await databaseServer.start();
  await run("npm", ["run", "build"]);
  app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(APP_PORT)], {
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  app.stdout.on("data", (chunk) => output.push(chunk.toString()));
  app.stderr.on("data", (chunk) => output.push(chunk.toString()));
  await ready();

  console.log("Health check and error paths:");
  step("health check reports ok with the database up");
  let check = await health();
  assert.equal(check.status, 200);
  assert.deepEqual(check.body, { status: "ok", checks: { database: "ok" }, release: "local" });
  assert.equal((await request("/api/health")).headers.get("cache-control"), "no-store");

  step("signed-out requests are refused");
  assert.equal((await request("/api/metrics")).status, 401);
  assert.equal((await request("/api/export")).status, 401);
  assert.equal((await request("/home")).status, 307);

  step("wrong password and blocked sign-up");
  assert.equal((await auth("sign-in/email", { email: fixture.email, password: "wrong-" + randomUUID() })).status, 401);
  const blocked = { email: `blocked-${randomUUID()}@example.test`, password: randomUUID() };
  assert([200, 403].includes((await auth("sign-up/email", { name: "Blocked", ...blocked })).status));

  step("signed-in reads, export and journal");
  const cookie = await login(fixture);
  const sessionTokens = cookie.split("; ").map((pair) => decodeURIComponent(pair.split("=").slice(1).join("=")));
  const metrics = await request("/api/metrics", { headers: { cookie } });
  assert.equal(metrics.status, 200);
  assert.equal((await metrics.json()).metrics[0].steps, fixture.steps);
  assert.equal((await request("/api/export", { headers: { cookie } })).status, 200);
  assert.equal((await request("/home/journal", { headers: { cookie } })).status, 200);

  step("malformed imports are rejected");
  assert.equal((await json("/api/metrics", `{"steps": ${fixture.steps}, "note": "${fixture.note}"`, cookie)).status, 400);
  assert.equal((await json("/api/vitals", [{ date: "2026-11-01", hrv: 9999 }], cookie)).status, 400);
  assert.equal((await json("/api/vitals", "not json " + fixture.note, cookie)).status, 400);

  step("password reset and verification emails that fail to send");
  const reset = await auth("request-password-reset", { email: fixture.email, redirectTo: "/recover" });
  assert(reset.status < 600);
  const verify = await auth("send-verification-email", { email: fixture.email, callbackURL: "/" });
  assert(verify.status < 600);
  const authTokens = (await db.query("SELECT identifier, value FROM auth_verifications")).rows.flatMap((row) => [
    row.identifier.split(":").pop(),
    row.value,
  ]);
  assert(authTokens.length > 0, "the reset request stores a token");

  step("unknown page");
  assert.equal((await request("/no-such-page-" + randomUUID())).status, 404);

  step("database goes away");
  await databaseServer.stop();
  check = await health();
  assert.equal(check.status, 503);
  assert.deepEqual(check.body.checks, { database: "unavailable" });
  assert.equal((await request("/api/metrics", { headers: { cookie } })).status, 503);
  assert.equal((await request("/api/export", { headers: { cookie } })).status, 503);
  assert.equal(
    (await json("/api/vitals", [{ date: "2026-11-02", hrv: 55, restingHeartRate: 58 }], cookie)).status,
    503,
  );
  const signedInPage = await request("/home", { headers: { cookie } });
  assert(signedInPage.status >= 300, "a signed-in page does not render without the database");
  const signIn = await auth("sign-in/email", { email: fixture.email, password: fixture.password });
  assert(signIn.status >= 400, "sign-in fails without the database");

  step("database comes back and the health check recovers");
  databaseServer = new PGLiteSocketServer({ db, host: "127.0.0.1", port: DB_PORT });
  await databaseServer.start();
  for (let attempt = 0; attempt < 10 && check.status !== 200; attempt++) {
    await sleep(1000);
    check = await health();
  }
  assert.equal(check.status, 200);
  assert.equal((await request("/api/metrics", { headers: { cookie } })).status, 200);

  // Let the server flush anything it logs asynchronously.
  await sleep(1500);
  const log = output.join("");
  const forbidden = {
    "fixture email": fixture.email,
    "blocked sign-up email": blocked.email,
    "fixture password": fixture.password,
    "blocked sign-up password": blocked.password,
    "check-in note": fixture.note,
    "metric value": String(fixture.steps),
    "database password": databasePassword,
    "database URL": "postgresql://",
    "auth secret": secrets.authSecret,
    "Resend API key": secrets.resendKey,
    "reset or verification link": "/reset-password/",
    "verification link": "/verify-email",
    "token query parameter": "token=",
    ...Object.fromEntries(sessionTokens.map((token, index) => [`session cookie ${index + 1}`, token])),
    ...Object.fromEntries(authTokens.map((token, index) => [`auth token ${index + 1}`, token])),
  };
  const leaks = Object.entries(forbidden).filter(([, value]) => value && log.includes(value));

  const lines = [
    ...new Set(
      log
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    ),
  ];
  console.log(`\nServer output (${lines.length} distinct lines):`);
  for (const line of lines) console.log("  | " + line.slice(0, 200));

  // The error paths above must have logged something, or this check proves nothing.
  assert(log.includes("Health check: the database is unreachable."), "the health check logs its failure");
  assert(!log.includes("uncaughtException"), "a dropped database connection is handled, not uncaught");
  assert(!log.includes("connectionParameters"), "database client internals are not printed");
  assert(!log.includes("# SERVER_ERROR"), "auth errors are logged by type, not printed whole");
  assert(!/^\s*at async /m.test(log), "no stack traces in the server output");
  if (leaks.length) {
    for (const [name] of leaks) console.error("LEAK: server output contains the " + name + ".");
    throw new Error(`Server output contains ${leaks.length} kind(s) of private data.`);
  }
  console.log(
    `\nPASS health check up/down/recovered, ${Object.keys(forbidden).length} private values checked against ${lines.length} lines of server output, none found.`,
  );
} finally {
  if (app && app.exitCode === null)
    await new Promise((resolve) => {
      app.once("exit", resolve);
      app.kill("SIGTERM");
    });
  await databaseServer.stop().catch(() => {});
  await db.close();
}
