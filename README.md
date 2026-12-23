# Baseline+

Baseline+ puts your training, sleep and how you felt each day in one place, so you can see how they line up over weeks instead of guessing day to day.

It's live at [baselineplus.app](https://baselineplus.app). Sign-up is invite-only for now, but anyone can open the sample dashboard at [/demo](https://baselineplus.app/demo). It's still a small personal project, and where it goes next is being worked out. There's an early iPhone app in `mobile/` too. It's built with Next.js, TypeScript, PostgreSQL and Better Auth, and it runs on free tiers.

Baseline+ is not a medical device and doesn't give medical advice.

**Using the app?** The [user guide](docs/guide/README.md) covers signing in, importing Apple Health, the daily check-in, reading the dashboard, and your data and privacy.

**Working on the code?** Keep reading.

## Running it locally

You'll need Node 22.12 or newer, `psql`, and a PostgreSQL database. Any provider works. The owner's copy runs on a Neon free-tier database.

1. Copy `.env.example` to `.env.local`.
2. Set `DATABASE_URL` to your connection string. For local PostgreSQL without TLS, drop `?sslmode=require` from the end.
3. Generate an auth secret with `openssl rand -base64 32` and put it in `BETTER_AUTH_SECRET`. Set `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` to the address the app runs at (`http://localhost:3000` locally).
4. Set `BASELINE_OWNER_EMAIL` to your own address. That account can always sign up, and it's the only one that can invite other people (see [Inviting beta users](#inviting-beta-users)). Leave it empty to close registration completely, invites included. It only affects new sign-ups, so existing accounts keep working either way.
5. Load the environment into your shell and set up the database:

```bash
set -a
source .env.local
set +a
npm run db:migrate
npm run db:migrate:providers
npm run db:migrate:webhook-minimization
npm run db:migrate:auth
npm run db:migrate:optional-readiness
npm run db:migrate:journal
npm run db:migrate:apple-health
npm run db:migrate:check-in-fields
npm run db:migrate:beta-invites
npm run db:migrate:check-in-faces
npm run db:migrate:auth-rate-limits
npm run db:migrate:profile-photos
npm run db:migrate:import-sources
npm run db:migrate:device-sync
npm run db:migrate:apple-health-details
npm run db:migrate:check-in-reminder
npm run db:migrate:about-you
npm run db:migrate:analysis-results
npm run db:seed
```

Run the migrations in that order. They map to the files in `database/migrations/`, oldest first. Sign-in stops working until 011 is applied, because the sign-in limits are stored in that table. A pull request that adds a migration also adds its `db:migrate:...` script, so check `package.json` after pulling.

These commands run against whatever `DATABASE_URL` is in your shell. The owner's `.env.local` points at the Neon `dev` branch, so they don't touch production. See [The live site and staging](#the-live-site-and-staging) for running a migration on production.

If `psql` fails with an error about `root.crt` on a managed database like Neon, add `PGSSLROOTCERT=system` to `.env.local` (or put it in front of the command). That tells `psql` to trust the system's certificates.

6. Install dependencies and start the app:

```bash
npm ci
npm run dev -- -H 127.0.0.1
```

Next.js reads `.env.local` only when it starts, so restart `npm run dev` after changing it.

### The demo account and sample dashboard

The seed gives the demo account (`demo@baseline.example`) six weeks of made-up records ending on the day you run it: runs, rides, swims, yoga and some light strength work, daily check-ins with the POTS starter set filled in (dizziness, brain fog, fluids, salt and so on), and one rough week in the middle. Running the seed again resets the demo account's records.

To sign in as the demo account, set `BASELINE_DEMO_PASSWORD` to a password of at least 12 characters and run `NODE_ENV=development npm run auth:bootstrap-demo`. That marks only the demo user as verified and creates or updates its password. The script refuses to run outside development.

The public page at `/demo` shows the same sample weeks through the same dashboard you see when signed in. It's read-only and never touches account records. Both the seed and `/demo` come from `src/lib/sampleData.ts`. After changing that file, run `npm run db:seed:generate` to rewrite `database/seed.sql`.

### Email

New accounts verify their email address, and password resets go out by email. Locally, use Mailpit with its listeners kept on loopback:

```bash
mailpit --listen 127.0.0.1:8025 --smtp 127.0.0.1:1025
```

Set `BASELINE_MAIL_TRANSPORT=mailpit` and open `http://127.0.0.1:8025` to see the messages. Production refuses Mailpit.

For real email there are two options:

- **Resend.** This is what the live site uses, sending from `hello@baselineplus.app`. Set `BASELINE_MAIL_TRANSPORT=resend`, a server-side `RESEND_API_KEY` and `RESEND_FROM_EMAIL` on a domain you've verified with Resend. Resend's free plan covers 100 emails a day and 3,000 a month.
- **Gmail.** Also free, and handy if you don't have a domain. Make a Gmail account just for Baseline+, turn on 2-Step Verification, and create an app password at myaccount.google.com/apppasswords. Then set `BASELINE_MAIL_TRANSPORT=gmail`, `GMAIL_USER` to the address and `GMAIL_APP_PASSWORD` to the app password. Mail goes out as "Baseline+" from that address, up to roughly 500 messages a day.

Replies to `hello@baselineplus.app` are forwarded to the owner's inbox by Cloudflare Email Routing.

The wording and layout of every email live in `src/lib/emailTemplates.ts`. Each email has a plain-text version and a designed HTML version, and its image travels inside the message, so nothing depends on the app being online. To see them in a browser, run `npm run email:preview` and open the files in `email-previews/`. The images live in `scripts/email-art/`: the invite's photo is a JPEG cropped from one of the site photos, and the other two are SVG illustrations. After changing one, run `npm run email:art` to rebuild what the emails carry.

### Inviting beta users

Sign-up is invite-only. Signed in as the owner, open **Settings > Beta invites** and add someone's email address. That address can then create an account, and nobody else can. You can copy a sign-up link to send yourself, which opens the create-account form with their address filled in, or have the app email it to them. Removing an invite stops a sign-up that hasn't happened yet. It doesn't touch an account that already exists, so delete that separately if you need to.

One catch with email: Resend's shared test sender (`onboarding@resend.dev`) only delivers to the address on your Resend account. While `RESEND_FROM_EMAIL` uses it, invited people won't get their invite or their verification email, and the Beta invites section says so and hides the email options. Gmail, a verified Resend domain, or Mailpit locally don't have this limit.

The sign-in page offers verification resend and password recovery. Each email endpoint allows one request per client per minute. Reset links expire after 30 minutes, and a successful reset signs out every other session. Keep auth callback URLs out of proxy and hosting logs.

For synthetic testing, use a throwaway database and an owner address at `example.test`. Integration tests need their own empty database too. On a managed database, use the provider's TLS connection string.

## The live site and staging

There are three copies of the app, each with its own Neon database branch:

| | Address | Database |
|---|---|---|
| Production | https://baselineplus.app (deploys from `main`) | Neon `production` branch, real data |
| Staging | A Vercel preview for every pull request and branch | Neon `staging` branch, demo data only |
| Your laptop | http://localhost:3000 | Neon `dev` branch, a copy of production you can break |

Everything runs on free plans: Vercel Hobby and Neon's free tier. The domain is registered with Cloudflare, which also handles DNS. `vercel.json` pins the server code to Portland (`pdx1`) so it sits next to the database in us-west-2, and only `main` deploys to production.

**Production** settings live in the Vercel project (Production environment), not in the repo. They match `.env.example`, except that `DATABASE_URL` uses Neon's pooled connection string (the host has `-pooler` in it), `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` are `https://baselineplus.app`, and `BETTER_AUTH_SECRET` is its own value. Google sign-in is turned on in production, with the Google client's callback set to `https://baselineplus.app/api/auth/callback/google`.

Vercel doesn't run migrations, so apply a pull request's migration to the production branch yourself before you merge it. Because `.env.local` points at `dev`, set `DATABASE_URL` to the production branch's connection string for that one command (for example `DATABASE_URL='<production url>' npm run db:migrate:...`), then merge. If the site misbehaves after a deploy, [When the site is down](docs/when-the-site-is-down.md) covers the health page at `/api/health`, rolling back in Vercel and reading the logs.

**Staging.** Vercel builds a preview of every pull request. Previews use the Preview settings in Vercel, which point at the staging database and leave `BETTER_AUTH_URL` unset (each preview works out its own address; see `src/lib/appUrl.ts`). Google sign-in is off there. When a preview of a pull request that's ready for review is up (drafts and branches without a PR are skipped to save Actions minutes), the **Staging** workflow wipes the staging database, rebuilds it with that commit's migrations and the demo seed, and runs `e2e/staging-smoke.spec.ts` against the preview: public pages, demo login, saving a day and a check-in, and signing out. The result shows up as a check on the pull request. Preview sites sit behind Vercel's login, so open them while signed in to Vercel; the tests get through with Vercel's automation bypass secret.

**Checks on pull requests.** The **CI** workflow runs **Checks** (lint, type check, unit and database tests) on every push to a PR, and **Release checks** (the production-build checks and the private account rehearsal) once the PR is ready for review, so open work-in-progress PRs as drafts. **Mobile app** runs only when `mobile/` changes, and PRs that only touch docs or Markdown skip the work. Nothing runs on pushes to `main`, since a PR must be up to date with `main` before it merges; run CI by hand from the Actions tab when you want a full pass. Vercel also skips building commits that only change docs, Markdown or `mobile/`. This keeps the repo well under GitHub Free's 2,000 Actions minutes a month if it goes private.

The workflow needs three repository secrets: `STAGING_DATABASE_URL` (the staging branch's pooled connection string), `STAGING_DEMO_PASSWORD` (the demo account's password on staging, 12+ characters) and `VERCEL_AUTOMATION_BYPASS_SECRET`. To rebuild staging by hand: `STAGING_DATABASE_URL=... BASELINE_DEMO_PASSWORD=... npm run staging:reset`. The reset refuses to touch a database with any account other than the demo account, so it can't wipe production by mistake.

## Data model

`users` owns daily records. `daily_metrics` remains the dashboard projection, one row per user and local date, indexed by `(user_id, metric_date DESC)`. `metric_contributions` stores the existing detail-page contributions.

The provider foundation adds `provider_connections` for consent/scopes and encrypted-token fields, `provider_records` for external identity and normalization status, `activities` and `activity_sources` for cross-provider workout reconciliation, typed `metric_observations`, `daily_metric_aggregates`, and algorithm-versioned `recovery_scores`. `provider_sync_cursors` and `provider_sync_jobs` support backfill and incremental work; `provider_webhook_events` stores only event identifiers/status, not raw webhook payloads. Provider records can carry retention deadlines so provider-specific purge policies can be enforced.

Oura and Garmin sync use `provider_connections` for the connection and its encrypted access (see [Connected devices](#connected-devices)). The other tables are foundation only: webhook handlers, workers, device companions, and the recovery score pipeline are not implemented yet. Strava is intentionally not connected: its API policy caps storage at seven days and appears to prohibit the cross-source analytics Baseline+ needs. Obtain written provider clarification and legal approval before implementing any Strava-derived storage or scoring.

`analysis_results` keeps the latest result of each analysis in `src/lib/analysis/`, with the method version and a fingerprint of the records behind it. The server reuses a saved result only while both still match, so editing or deleting a record always leads to a new answer. The dashboard gets the results from `/api/metrics` and the phone app from `/api/insights`.

`npm run bench:analysis` runs each analysis on 400 made-up people whose right answer is known, and prints how often it finds a pattern that isn't there or misses one that is. A smaller version runs with the unit tests and fails if a method drifts past its limits. When you change a method, raise its version in `analyses.ts` so saved results are replaced. [docs/flares.md](docs/flares.md) covers how flares are found, and a test on real symptom diaries of whether they can be predicted. The studies behind each analysis are in `src/lib/research/library.ts`, which also feeds the `/research` page, and `wording.ts` holds the safety rules as tests.

Before building more connectors, use the authenticated server session as the sole source of user identity. Store provider tokens only encrypted at rest, never return credentials to the client, request minimal scopes, verify webhook signatures, enqueue event processing, and implement disconnect, provider revocation, user deletion, retention purges, and periodic reconciliation.

Chart queries read a bounded window of recent records; averages are computed in PostgreSQL across the user's full history. Imports are validated on the server and inserted in a transaction. For CSV imports, if any date already exists, the whole batch is rejected. Apple Health imports skip dates that already exist instead (see below). `DATABASE_POOL_MAX` tunes the application connection pool; serverless deployments should use a provider's pooled connection endpoint.

## Sign-in and accounts

The welcome page supports email and password sign-up and log-in, plus Google when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set. Google never creates an account by itself: it only signs in to an existing one that uses the same verified email. New accounts must verify their email before signing in; after following the link, they are signed in and sent on to `/home` (the link lands on `/`, which forwards signed-in visitors and explains an expired or used link). The dashboard and metrics API derive the user ID from the validated Better Auth session. The Sign out button sits at the bottom of the sidebar.

Settings is split into pages under `/home/settings`: **Account** (name, email, password, Google, closing the account), **Plan & billing** (free during the beta), **Daily check-in**, **Connected devices** (Oura and Garmin sync), **Data & privacy** (download and delete), and **Beta invites**, which only the owner sees. Migration `004_auth.sql` preserves existing user IDs and data, but existing users do not automatically gain credentials or verified status.

## Daily reminder

People can turn on one check-in reminder a day in Settings > Daily check-in. It's a web push notification, so it needs no app store or paid service. iPhones only allow it once the site is on the Home Screen (iOS 16.4 or later), which is what `src/app/manifest.ts` and `public/sw.js` are for.

It stays hidden until `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` are set. Create the pair once with `npx web-push generate-vapid-keys`, use the same pair for good (new keys disconnect every phone), and set `CRON_SECRET` too. `vercel.json` calls `/api/cron/check-in-reminders` once in each hour of the day, as 24 separate daily jobs, because Vercel Hobby only runs a job once a day. Hobby also picks the minute, so a reminder set for 8 PM arrives some time between 8 and 9. Each run reminds the people whose local hour it is and who haven't checked in yet.

## CSV import

The Import data page accepts CSV files with the following columns. The last column is optional:

```text
date,steps,moveCalories,restMinutes,breatheMinutes,readinessScore
```

Each row belongs to the calendar date supplied by the source. Enter a local YYYY-MM-DD date, including for historical records after travel. The importer does not shift a row to the server timezone or infer how to split a session crossing midnight. Supply daily totals for steps (count), move (active kcal), rest and breathwork (minutes, 0–1440 each). Rest is the source's recorded rest time; it does not imply measured sleep. The four totals are required: zero means an observed zero. Leave an unknown readiness score blank or omit its column. A supplied 0–100 score comes from the source and is displayed with its origin. Baseline+ does not calculate a readiness score.

CSV rows store totals without creating event details. The import preview identifies the destination account. Any duplicate date rejects the entire batch. To transfer totals previously saved by this browser, open **Import earlier browser data**, preview them and confirm the account. The original browser copy is retained. Existing database rows and any earlier contribution history are preserved by migration 005. Before reverting to a schema that requires scores, review missing scores explicitly; assigning zero would change their meaning.

## Connected devices

**Settings > Connected devices** syncs Oura and Garmin without export files. A connected service syncs when its owner opens the app (at most once an hour), when they press Sync now, and once a day from the Vercel cron job in `vercel.json`, which is all the Hobby plan allows. The first sync reads the last 90 days. Later ones re-read a week, because rings and watches upload late and sleep gets revised.

To turn it on, set these in `.env.local`, or in Vercel's Production environment for the live site, then redeploy:

| Variable | Value |
| --- | --- |
| `DEVICE_SYNC_KEY` | `openssl rand -base64 32`. Encrypts saved access. If it's lost or changed, everyone has to disconnect and connect again. |
| `OURA_CLIENT_ID`, `OURA_CLIENT_SECRET` | From an app made at [developer.ouraring.com](https://developer.ouraring.com), with the redirect address `<BETTER_AUTH_URL>/api/connections/oura/callback` and the `daily` and `session` scopes. |
| `CRON_SECRET` | `openssl rand -hex 32`. Vercel sends it with the daily run, and the route refuses everyone else. |

**Oura** works for any account, up to 10 people until Oura approves the app. Each person needs an active Oura Membership. **Garmin** uses its Personal API with a key from Garmin Connect. Garmin's terms only allow a personal key in a tool its owner runs, so only `BASELINE_OWNER_EMAIL` sees the form. Other people would need Garmin's Starter Access. Keys last up to a year, then a new one has to be pasted in. **Apple Health** has no web access at all: the iPhone app reads it on the phone and sends the days to `/api/apple-health`, which saves them under the same rules (see [docs/api.md](docs/api.md)).

A sync fills in blank totals and updates numbers it wrote itself. `synced_day_totals` remembers what it wrote, so it never changes another source's total, a day corrected by hand, or a day that was deleted. Heart readings follow the same rule per day. The code is in `src/lib/deviceSync/`. Garmin doesn't document its responses, so that reader follows other open-source clients.

## Apple Health import

The Import data page leads with Apple Health, with illustrated steps for getting the export off an iPhone (Health, profile picture, Export All Health Data, then AirDrop or Save to Files). You can drag the `apple_health_export` folder onto the page, pick it with Choose folder, or choose `export.zip` or `export.xml` directly. On an iPhone or iPad, where browsers can't pick folders, choose the zip from Files. The file is read in the browser, a piece at a time, so a several-hundred-megabyte export is fine and the raw health data never leaves your computer. Only the daily totals are sent to the server, in batches of 1,000 days.

How the totals are worked out:

- **Steps** come from `StepCount` records. The iPhone and Apple Watch both count the same walk and the export keeps both copies, so for each day the Watch's count is used if there is one, otherwise the iPhone's, otherwise the app that recorded the most.
- **Move** is the Activity ring total from `ActivitySummary` when the day has one. Otherwise it's `ActiveEnergyBurned` from one device, picked the same way as steps. kJ is converted to kcal, and Cal is treated as kcal. Resting energy (`BasalEnergyBurned`) is left out. A ring of 0 with no energy records usually means the Watch wasn't worn, so that day gets no move total.
- **Rest** is time asleep from `SleepAnalysis`: Core, Deep, REM, and the older plain "Asleep" value. In Bed and Awake don't count. Segments less than four hours apart are treated as one night, and the night counts toward the day you woke up. If a sleep app and the Watch both tracked the night, the Watch wins.
- **Breathwork** is `MindfulSession` time. Sessions from different apps are added together, with any overlap counted once.

Every record carries its own UTC offset, and its day is the local date in that offset. A walk at 00:30 in Tokyo belongs to that Tokyo date even though it was still the previous day in UTC. Apple Health has no readiness score, so it stays blank.

- **HRV** is the mean of the day's `HeartRateVariabilitySDNN` readings in ms, and **resting heart rate** the mean of `RestingHeartRate` in bpm, each from one device picked the same way as steps. Readings outside 1–300 ms or 20–250 bpm are dropped as glitches. They're sent to `POST /api/vitals` and stored in `daily_metric_aggregates` (`hrv_sdnn`, `resting_heart_rate`). A day can have heart readings without any totals, and importing again replaces a day's readings, so a newer export fills them in for days already saved. The check-in prompts compare them with the 28 days before.

- **Symptoms** (`HKCategoryTypeIdentifierDizziness` and the rest of Apple's symptom types) keep the day's worst severity: Not Present 1, Mild 2, Moderate 3, Severe 5, or null when none was given. They go to `imported_symptoms` (migration 015), apart from check-in answers, and the dashboard merges the two with the person's own answer winning.
- **High heart rate alerts** are the day's `HighHeartRateEvent` count, stored as `high_heart_rate_alerts` in `daily_metric_aggregates`.
- **Workouts** go to `activities` with `import_source = 'apple_health'`. Overlapping copies from two apps are kept once, the Watch's first. The dashboard's charts add them to days that have no sport session yet, and daily totals never change.

Symptoms and workouts are sent to `POST /api/imported-details`. Single heart rate samples and everything else in the export are ignored for now.

Some days won't have all four totals, for example steps but no sleep data. Migration 007 lets a total be blank for that reason. A blank total means nothing was recorded, and 0 still means a recorded zero. Blank totals are left out of averages, trends and comparisons rather than counted as 0. CSV rows still need all four totals.

The preview lists the new days, where each number came from, how many days have blank totals, and which days are already saved. Days already saved, whether they came from an earlier export, a CSV or the journal, are never overwritten, so it's safe to import a newer export that overlaps an older one. Fix a single day by hand in the journal. Apple Health rows are labeled with their own `apple_health` source, so personal comparisons only compare them with other Apple Health days.

## The dashboard

The signed-in dashboard at `/home` leads with readiness for the latest recorded day. The headline comes from the score alone: 70 or more reads "Ready to train", 50 to 69 "Take it steady", and under 50 "Recovery day", with the difference from your 28-day median underneath. Baseline+ doesn't calculate readiness itself. The score has to come from an import, and Apple Health doesn't supply one, so many days show "No readiness score today".

Below that are cards for steps, move, rest and breathwork, each compared with the median of the 28 days before (it needs at least four recorded days). The training chart stacks minutes by sport for 2 weeks, 6 weeks or 3 months, draws readiness on top and shades days where energy was 2 or lower. Sports are worked out from activity names, so walks and anything unrecognised are left off the chart. The comparisons table shows the change from the previous recorded day and from your all-time average. The component lives in `src/components/dashboard/Dashboard.tsx`, and `/demo` renders the same component with sample data.

## Checks before a pull request

```bash
npm run lint
npx next typegen
npx tsc --noEmit
npm run test:coverage
npm run build
```

CI runs these on every pull request, plus the staging smoke test described above. Run `npm run test:integration` with `DATABASE_URL` set to a fresh, empty disposable PostgreSQL database. The suite applies migrations 001–011 and exercises per-account reads and atomic writes.

For the browser rehearsal, use a separate freshly migrated disposable database, a local Mailpit instance, `BASELINE_MAIL_TRANSPORT=mailpit`, and a fresh `qa-<uuid>@example.test` as `BASELINE_OWNER_EMAIL`. Set both app URLs to `http://localhost:3300`. Start the app with `npm run dev -- -H 127.0.0.1 -p 3300`. Export the same fixture owner and transport in the test shell. Run `npx playwright install chromium` once, then `npm run test:e2e` (or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to a local Chromium). It exercises verification, import, reset-link reuse, credential change and session invalidation. To run the equivalent HTTP lifecycle checks against a separate fresh fixture, set `BASELINE_API_ONLY=1` in the test shell. The database and inbox should contain synthetic records only.

## Project history

Baseline+ grew out of the original Baseline prototype. Its repository on GitHub is kept as a record of the first design, and everything since happens here. Password recovery and verification resend build on work from the earlier `feat/create-login` branch. Changes land on `main` through pull requests.

## Journal, Google linking and check-ins

**Settings > Account** handles password changes and Google linking. To set up Google on your own copy, register the web client callback as `<BETTER_AUTH_URL>/api/auth/callback/google` and set both server-side Google variables. Linking needs a verified Baseline+ email and a sign-in from the last five minutes, and the Google account has to use the same verified email. If you register a new Google client, try linking, signing out, Google sign-in, cancelling and disconnecting with a test account before a real one. The implementation uses Better Auth 1.7.31, its internal account ID for unlinking, and the identity scopes openid, email and profile. See the [account linking guide](https://better-auth.com/docs/concepts/users-accounts) and [Google provider guide](https://better-auth.com/docs/authentication/google).

The daily journal uses the selected local date. A check-in may exist without totals. Leave a total blank if it wasn't recorded; a day needs at least one. Edits require the revision that was displayed, so a stale tab cannot overwrite another save. Manual corrections keep the original source and are labeled in the journal and export. Corrected imports are compared with other corrected imports. A total with underlying activities can be removed with confirmation but cannot be edited independently of its activities. The signed-in JSON download includes all saved daily totals, activity details and check-ins, including dates outside the dashboard window. Store downloaded files privately.

The check-in on each journal day uses the fields set under Settings > Daily check-in. Scores run from 1 to 5 with a short description for each number, and anything left empty is saved as not recorded rather than as a low score or a no. Hiding a field keeps its history. Deleting one removes its answers as well.

### Backup and deletion

There are two ways to remove data. **Delete all data**, under **Settings > Data & privacy**, clears every saved day, activity, Apple Health and CSV import, and check-in, and disconnects Oura and Garmin so the next sync can't bring the days back. It keeps the account and its sign-in methods. It asks you to type DELETE first and is handy for starting over after a test import. It doesn't remove your check-in field setup.

**Delete my account**, at the bottom of **Settings > Account**, requires the current password and typing DELETE. The active database removes the account, sign-in methods, sessions, daily records and check-ins. The owner's database is on Neon's free plan, whose restore history keeps up to 6 hours of changes, so deleted records can be recovered from it for up to 6 hours and then they're gone. The app makes no other copies of real data. **Settings > Data & privacy** explains this to users. If a restore is ever needed, follow [Restoring the database](docs/restoring-the-database.md), which covers reapplying deletions made after the restore point.

For a disposable rehearsal, use two synthetic accounts in an isolated local PostgreSQL instance. Save an offline backup before deleting the first fixture. Restore into a separate offline instance with email delivery and public access disabled. Reapply approved deletions since the snapshot using the original account UUIDs and invalidate restored sessions and outstanding verification tokens before permitting access. Verify the deleted fixture has no rows and the retained fixture still has its original totals and check-ins. Destroy the disposable backup after verification. Treat any snapshot with an unknown deletion history as unsuitable for serving user traffic.


### Private release checks

The fixture tests cover password and simulated Google sign-ins for the same user ID, cancelled consent, a mismatched email, an unverified identity, a provider identity owned by a second fixture, repeated callbacks, and unlinking. Real owner Google consent and delivery to the owner mailbox are separate acceptance steps.

Use the sample CSV in `public/examples` to exercise daily intake. The JSON API accepts up to 5 MiB per request, 5,000 dates, and 500 entries in each contribution list per day. To inspect availability locally, request the public sample dashboard, then verify that a signed-out request to `/api/export` returns 401. A signed-in read of the journal checks database availability. Keep request bodies, query strings, cookies, and export contents out of logs. For a failed release, stop the new process and start the prior application against a compatible schema. Preserve nullable scores and journal tables when rolling back application code. Restore a snapshot only into an isolated target and reconcile deletions before serving it.

## The phone app

`mobile/` holds an Expo (React Native) app for iPhone. So far it's the shell: Today, Check-in and More tabs in the same look as the site. The server side of app sign-in is done (Better Auth's Expo plugin, checked by `npm run test:app-sign-in`), and the app reads and saves data through the JSON routes in [docs/api.md](docs/api.md). [mobile/README.md](mobile/README.md) explains how to run it in the iOS Simulator or on your own iPhone without a paid Apple account.

## Other docs

- [User guide](docs/guide/README.md): plain-language help for people using the app.
- [Metric and date contract](docs/metric-date-contract.md): what a day, a total and a comparison mean.
- [Private build acceptance](docs/private-build-acceptance.md): migrations, rollback and the reproducible account rehearsal.
- [Mobile app plan](docs/mobile-app.md): what the iPhone app does, how it's built, and what it costs.
- [Phone app](mobile/README.md): the Expo app in `mobile/`, and how to run it in the iOS Simulator or on your own iPhone for free.
- [Check-in and today API](docs/api.md): the signed-in JSON routes the phone app uses to read the check-in form, save a day and show today's summary.
- [When the site is down](docs/when-the-site-is-down.md): the health page, Vercel rollback, reading the logs, and `npm run test:health-logs`.
- [Restoring the database](docs/restoring-the-database.md): Neon's 6-hour restore history, step-by-step restore, and redoing deletions afterwards.
- [Ready task decisions](docs/ready-task-decisions.md): decisions behind manual entry, check-ins, comparisons, intake and retention, recorded on 26 November 2026.

The [ready task decisions](docs/ready-task-decisions.md) define manual entry, quick check-ins, comparison coverage, intake selection and data retention. Run `npm run test:local-release` for the disposable local production-mode PGlite rehearsal. It also checks the sign-in and write protections listed in [auth and write protections](docs/auth-and-write-protections.md). PostgreSQL 16 CI remains the full database and restore check.
