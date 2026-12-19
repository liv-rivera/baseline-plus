# When the site is down

A short checklist for when https://baselineplus.app stops working or something looks wrong. Most problems fall into one of three buckets: the database, a bad deploy, or a setting on Vercel.

## 1. Check the health page

Open https://baselineplus.app/api/health.

| What you see | What it means |
| --- | --- |
| `{"status":"ok","checks":{"database":"ok"},"release":"abc1234"}` | The app is running and can reach Neon. `release` is the first 7 characters of the commit that's deployed. If something still looks broken, it's in that release's code: go to step 3. |
| `{"status":"unavailable",...}` with a 503 | The app is running but can't reach the database. Go to step 2. |
| A Vercel error page, or nothing loads | The deploy itself is broken or the domain is off. Go to step 3. |

The health page is public and shows nothing about any account. You can point a free uptime monitor (for example UptimeRobot's free plan) at it if you want an email when the site goes down.

## 2. The database is unreachable

1. Open [console.neon.tech](https://console.neon.tech) and pick the Baseline+ project. Check that the main branch's compute is running and that the project isn't over the free plan's limits. Neon's [status page](https://neonstatus.com) shows wider outages.
2. A compute that was asleep wakes on the next request, so reload the health page once or twice before going further.
3. If Neon is fine, check that `DATABASE_URL` in Vercel (Settings > Environment Variables) is still the pooled connection string, the one with `-pooler` in the host. If you changed it, redeploy (Deployments > the latest one > Redeploy) so the app picks it up.
4. If a migration went wrong or data was damaged, follow [Restoring the database](restoring-the-database.md).

Local and live share the same Neon database, so a broken database breaks both. `npm run dev` showing "Your records are temporarily unavailable" is the same problem.

## 3. A bad deploy

Every merge to main deploys straight to the live site.

1. In Vercel, open the project > **Deployments**. Find the last deploy that worked (the one before the merge that broke things).
2. Open its menu and choose **Instant Rollback** (on Hobby you can roll back to the previous production deploy). The site switches back in seconds. Nothing in the database changes.
3. Then fix the problem in a new PR, or revert the merge on GitHub. The next merge to main deploys normally again.

If the bad merge included a migration, rolling back the code doesn't undo the migration. Usually the old code still works with the newer schema. If it doesn't, see [Restoring the database](restoring-the-database.md).

## 4. Reading the logs

Vercel keeps runtime logs for **one hour** on the Hobby plan (project > **Logs**). Look there soon after a problem. Older entries are gone.

The app writes fixed sentences to the logs, like `Unable to export account records.` or `Health check: the database is unreachable.`, and Better Auth's errors are cut down to their type and code, like `[Better Auth] ERROR: INTERNAL_SERVER_ERROR [Error (ECONNREFUSED)]`. When the database is down you may also see a longer `# SERVER_ERROR` or `Failed to get session` entry with a stack trace and the database's address. That's the libraries' own output and it holds no account data. Logs never include emails, passwords, session or reset tokens, email links, notes or metric values. `npm run test:health-logs` checks that (see below), so if you ever spot one of those in a log, treat it as a bug.

What the common lines mean:

| Log line | Meaning |
| --- | --- |
| `Health check: the database is unreachable.` | Step 2. |
| `[Better Auth] ERROR: ... [Error (ECONNREFUSED)]` or `(ETIMEDOUT)` | Also the database. |
| `[Better Auth] ERROR: Could not validate the database schema. Check your database connection.` | Better Auth couldn't reach the database when the app started. If the health page is ok now, it was a one-off (often Neon waking up). |
| `[Better Auth] ERROR: Failed to run background task: [AccountEmailError]` | An invite, verification or reset email failed to send. Check the Resend dashboard and `RESEND_API_KEY`. |
| `An idle database connection closed; the next request reconnects.` | Neon dropped an idle connection. Harmless on its own. |
| `Error: The Server Reference ID did not match the expected format.` | A bot or old browser tab sent a bad form request. Harmless. |
| `[Better Auth] WARN: Invalid password` | Someone typed a wrong password. Lots of these in a row mean someone is guessing, and the sign-in rate limit is doing its job. |

## 5. Email isn't arriving

Sign-in still works without email, but invites, verification and password resets don't. Check [resend.com](https://resend.com) > Emails for the failed send and Domains to confirm `baselineplus.app` is still verified. The DNS records live in Cloudflare.

## Checking this locally

`npm run test:health-logs` builds the app in production mode against a throwaway in-memory database and:

- checks the health page with the database up, down and back again
- runs the error paths: signed-out requests, wrong password, blocked sign-up, malformed imports, password reset and verification emails that fail to send, an unknown page, and signed-in requests while the database is down
- reads everything the server printed and fails if it contains the fixture's email, password, session cookie, reset or verification token, any email link, a check-in note, a metric value, the auth secret, the Resend key or the database connection string
- fails on uncaught errors in the output

It prints the server's full output at the end so you can see what a real log looks like. It touches nothing outside its own process.
