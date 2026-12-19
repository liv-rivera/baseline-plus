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
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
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
const fromApp = (route, { scheme = "baselineplus://", cookie, body } = {}) =>
  fetch(origin + route, {
    method: body ? "POST" : "GET",
    redirect: "manual",
    headers: {
      "expo-origin": scheme,
      "user-agent": "Baseline/1 CFNetwork Darwin",
      ...(body && { "content-type": "application/json" }),
      ...(cookie && { cookie }),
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

  console.log(
    "PASS app sign-in: email and password from the baselineplus:// app, session kept via cookie, other schemes refused, sign-out ends the session.",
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
