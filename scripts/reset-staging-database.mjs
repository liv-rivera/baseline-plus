// Rebuilds the staging database from scratch: every migration, the demo seed,
// and the demo account's password. Staging holds test data only, so this wipes it.
//
//   STAGING_DATABASE_URL=... BASELINE_DEMO_PASSWORD=... npm run staging:reset
//
// Safety: it refuses to run if the database has any account other than the
// demo account or disposable qa-*@example.test addresses, so pointing it at
// the production database by mistake stops before anything is touched.
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

const raw = process.env.STAGING_DATABASE_URL;
const demoPassword = process.env.BASELINE_DEMO_PASSWORD;
if (!raw) throw new Error("Set STAGING_DATABASE_URL to the staging database.");
if (!demoPassword || demoPassword.length < 12) {
  throw new Error("Set BASELINE_DEMO_PASSWORD (at least 12 characters) for the staging demo account.");
}
if (raw === process.env.DATABASE_URL) {
  throw new Error("STAGING_DATABASE_URL is the same as DATABASE_URL. Refusing to wipe it.");
}

// Schema changes go over a direct connection, not Neon's pooler.
const url = new URL(raw);
url.hostname = url.hostname.replace("-pooler.", ".");
const connectionString = url.href;

const pool = new Pool({ connectionString });
try {
  const { rows } = await pool.query(
    "SELECT to_regclass('public.users') IS NOT NULL AS has_users",
  );
  if (rows[0].has_users) {
    const real = await pool.query(
      `SELECT count(*)::int AS n FROM users
        WHERE lower(email) <> 'demo@baseline.example'
          AND lower(email) !~ '^qa-[a-z0-9-]+@example\\.test$'`,
    );
    if (real.rows[0].n > 0) {
      throw new Error(
        `This database has ${real.rows[0].n} real-looking account(s). It doesn't look like staging, so nothing was changed.`,
      );
    }
  }
  await pool.query("DROP SCHEMA IF EXISTS public CASCADE");
  await pool.query("CREATE SCHEMA public");
} finally {
  await pool.end();
}

const root = path.resolve(import.meta.dirname, "..");
const migrations = readdirSync(path.join(root, "database/migrations"))
  .filter((name) => /^\d+_.*\.sql$/.test(name))
  .sort();
const psql = (file) =>
  execFileSync("psql", [connectionString, "-q", "-v", "ON_ERROR_STOP=1", "-f", file], {
    stdio: ["ignore", "ignore", "inherit"],
  });
for (const name of migrations) {
  psql(path.join(root, "database/migrations", name));
  console.info(`Applied ${name}`);
}
psql(path.join(root, "database/seed.sql"));
console.info("Loaded the demo seed");

execFileSync(process.execPath, [path.join(root, "scripts/bootstrap-demo-account.mjs")], {
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "development",
    DATABASE_URL: connectionString,
    BASELINE_DEMO_PASSWORD: demoPassword,
  },
});
console.info("Staging database is ready.");
