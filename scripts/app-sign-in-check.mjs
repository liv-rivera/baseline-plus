import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { hashPassword } from "better-auth/crypto";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";

// Signs in the way the iPhone app does (Better Auth Expo client) against a
// local production build. The database is in memory and holds only this run's
// fixture account.
const db = await PGlite.create();
const databaseServer = new PGLiteSocketServer({
  db,
  host: "127.0.0.1",
  port: 35481,
});
const origin = "http://localhost:3327";
const env = {
  ...process.env,
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:35481/postgres",
  DATABASE_POOL_MAX: "1",
  BETTER_AUTH_URL: origin,
  NEXT_PUBLIC_APP_URL: origin,
  BETTER_AUTH_SECRET: randomUUID() + randomUUID(),
  BASELINE_OWNER_EMAIL: "",
  BASELINE_MAIL_TRANSPORT: "resend",
  // Made up: enough to start a Google sign-in, which never reaches Google here.
  GOOGLE_CLIENT_ID: "app-check-client",
  GOOGLE_CLIENT_SECRET: "app-check-secret",
  RESEND_API_KEY: "",
  RESEND_FROM_EMAIL: "",
};
let app;
function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`${command} failed.`)),
    );
  });
}
async function ready() {
  for (let attempt = 0; attempt < 90; attempt++) {
    if (app.exitCode !== null) throw new Error("The app stopped.");
    try {
      if ((await fetch(origin + "/demo")).ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("The app did not become ready.");
}

// What the Expo client sends: no Origin (native fetch), the app scheme in
// expo-origin, and the stored session cookie in a Cookie header.
const fromApp = (
  route,
  { scheme = "baselineplus://", cookie, body, headers } = {},
) =>
  fetch(origin + route, {
    method: body ? "POST" : "GET",
    redirect: "manual",
    headers: {
      "expo-origin": scheme,
      "user-agent": "Baseline/1 CFNetwork Darwin",
      ...(body && { "content-type": "application/json" }),
      ...(cookie && { cookie }),
      ...headers,
    },
    ...(body && { body: JSON.stringify(body) }),
  });
const cookieFrom = (response) =>
  response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");

try {
  for (const migration of (await readdir("database/migrations")).sort())
    await db.exec(await readFile("database/migrations/" + migration, "utf8"));
  const id = randomUUID(),
    password = randomUUID(),
    email = id + "@example.test";
  await db.query(
    "INSERT INTO users(id,email,display_name,email_verified) VALUES($1,$2,'App fixture',true)",
    [id, email],
  );
  await db.query(
    "INSERT INTO user_accounts(id,account_id,provider_id,user_id,password) VALUES($1,$2,'credential',$3,$4)",
    [randomUUID(), id, id, await hashPassword(password)],
  );
  await databaseServer.start();
  if (!process.argv.includes("--skip-build"))
    await run("npm", ["run", "build"]);
  app = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "3327",
    ],
    { env, stdio: "ignore" },
  );
  await ready();

  // Wrong password: refused.
  assert.equal(
    (
      await fromApp("/api/auth/sign-in/email", {
        body: { email, password: "wrong-password-123" },
      })
    ).status,
    401,
  );

  // Sign in from the app.
  const signIn = await fromApp("/api/auth/sign-in/email", {
    body: { email, password },
  });
  assert.equal(signIn.status, 200);
  const cookie = cookieFrom(signIn);
  assert.match(cookie, /session_token=/);

  // The stored cookie keeps the app signed in.
  const session = await (
    await fromApp("/api/auth/get-session", { cookie })
  ).json();
  assert.equal(session?.user?.email, email);
  assert.equal((await fromApp("/api/metrics", { cookie })).status, 200);

  // Another app's scheme, or Expo Go in production, can't use the session.
  for (const scheme of ["otherapp://", "exp://192.168.1.20:8081"])
    assert.equal(
      (await fromApp("/api/auth/sign-out", { scheme, cookie, body: {} }))
        .status,
      403,
    );
  assert.equal((await fromApp("/api/auth/get-session", { cookie })).ok, true);

  // Sign out from the app ends the session on the server.
  assert.equal(
    (await fromApp("/api/auth/sign-out", { cookie, body: {} })).status,
    200,
  );
  assert.equal(
    await (await fromApp("/api/auth/get-session", { cookie })).json(),
    null,
  );
  assert.equal((await fromApp("/api/metrics", { cookie })).status, 401);

  // Continue with Google: the app gets Google's address, then opens it through
  // the server so the system log-in window holds the matching state cookie.
  const startGoogle = (url) =>
    fromApp("/api/auth/sign-in/social", {
      body: { provider: "google", callbackURL: url, errorCallbackURL: url },
    });
  const google = await startGoogle("baselineplus:///");
  assert.equal(google.status, 200);
  const googleUrl = new URL((await google.json()).url);
  assert.equal(googleUrl.origin, "https://accounts.google.com");
  assert.equal(
    googleUrl.searchParams.get("redirect_uri"),
    origin + "/api/auth/callback/google",
  );
  const opened = await fetch(
    origin +
      "/api/auth/expo-authorization-proxy?" +
      new URLSearchParams({ authorizationURL: googleUrl.href }),
    { redirect: "manual" },
  );
  assert.equal(opened.status, 302);
  assert.equal(opened.headers.get("location"), googleUrl.href);

  // Turning Google down goes back to the app, without a session.
  const declined = await fetch(
    origin +
      "/api/auth/callback/google?" +
      new URLSearchParams({
        error: "access_denied",
        state: googleUrl.searchParams.get("state"),
      }),
    { redirect: "manual", headers: { cookie: cookieFrom(opened) } },
  );
  assert.equal(declined.status, 302);
  assert.match(declined.headers.get("location"), /^baselineplus:\/\//);
  assert.doesNotMatch(declined.headers.get("location"), /session_token/);

  // Another app can't have the sign-in sent to it.
  assert.equal((await startGoogle("otherapp:///")).status, 403);

  // Deleting the account in the app needs the password and the account's own id.
  const again = cookieFrom(
    await fromApp("/api/auth/sign-in/email", { body: { email, password } }),
  );
  const remove = (body, confirm = id) =>
    fromApp("/api/auth/delete-user", {
      cookie: again,
      body,
      headers: { "x-baseline-confirm-deletion": confirm },
    });
  assert.equal((await remove({ password: "wrong-password-123" })).status, 400);
  assert.equal((await remove({ password }, "someone-else")).status, 403);
  assert.equal((await remove({})).status, 403);
  assert.equal((await fromApp("/api/metrics", { cookie: again })).status, 200);
  assert.equal((await remove({ password })).status, 200);
  assert.equal((await fromApp("/api/metrics", { cookie: again })).status, 401);
  assert.equal(
    (await db.query("SELECT 1 FROM users WHERE id = $1", [id])).rows.length,
    0,
  );

  console.log(
    "PASS app sign-in: email and password from the baselineplus:// app, session kept via cookie, other schemes refused, sign-out ends the session, Google sign-in starts and returns to the app only, account deletion needs the password and ends the session.",
  );
} finally {
  if (app && app.exitCode === null)
    await new Promise((resolve) => {
      app.once("exit", resolve);
      app.kill("SIGTERM");
    });
  await databaseServer.stop();
  await db.close();
}
