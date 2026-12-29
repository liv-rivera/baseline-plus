# Setup and development

Running your own copy, the demo account, email, invites and the checks to run before a pull request.

## Running it locally

You'll need Node 22.12 or newer, `psql`, and a PostgreSQL database. Any provider works. The owner's copy runs on a Neon free-tier database.

1. Copy `.env.example` to `.env.local`.
2. Set `DATABASE_URL` to your connection string. For local PostgreSQL without TLS, drop `?sslmode=require` from the end.
3. Generate an auth secret with `openssl rand -base64 32` and put it in `BETTER_AUTH_SECRET`. Set `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` to the address the app runs at (`http://localhost:3000` locally).
4. Set `BASELINE_OWNER_EMAIL` to your own address. That account can always sign up, and it's the only one that can invite other people (see [Inviting people](#inviting-people)). Leave it empty to close registration completely, invites included. It only affects new sign-ups, so existing accounts keep working either way.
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
npm run db:migrate:beta-requests
npm run db:migrate:usage-counts
npm run db:migrate:fluid-goal
npm run db:migrate:event-plans
npm run db:migrate:coach-notes
npm run db:migrate:weekly-plan
npm run db:migrate:calendar-workouts
npm run db:seed
```

Run the migrations in that order. They map to the files in `database/migrations/`, oldest first. Sign-in stops working until 011 is applied, because the sign-in limits are stored in that table. A pull request that adds a migration also adds its `db:migrate:...` script, so check `package.json` after pulling.

These commands run against whatever `DATABASE_URL` is in your shell. The owner's `.env.local` points at the Neon `dev` branch, so they don't touch production. See [The live site and staging](live-site-and-staging.md) for running a migration on production.

If `psql` fails with an error about `root.crt` on a managed database like Neon, add `PGSSLROOTCERT=system` to `.env.local` (or put it in front of the command). That tells `psql` to trust the system's certificates.

6. Install dependencies and start the app:

```bash
npm ci
npm run dev -- -H 127.0.0.1
```

Next.js reads `.env.local` only when it starts, so restart `npm run dev` after changing it.

### The demo account and sample dashboard

The seed gives the demo account (`demo@baseline.example`) six weeks of made-up records ending on the day you run it: runs, rides, swims, yoga and some light strength work, daily check-ins with a starter set of symptoms filled in (dizziness, brain fog, fluids, salt and so on), sleep, overnight HRV and resting heart rate, and one rough week in the middle. Running the seed again resets the demo account's records.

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

The wording and layout of every email live in `src/lib/emailTemplates.ts`. Each email has a plain-text version and a designed HTML version, and its image travels inside the message, so nothing depends on the app being online. To see them in a browser, run `npm run email:preview` and open the files in `email-previews/`. The images live in `scripts/email-art/`: the invite's photo is a JPEG cropped from one of the site photos, and the others are SVG illustrations and the logo. After changing one, run `npm run email:art` to rebuild what the emails carry. The logo itself is drawn once, in `scripts/brand/logo.svg`; `npm run brand:render` turns it into every app and website icon.

### Inviting people

Sign-up is invite-only. Signed in as the owner, open **Settings > Beta invites** and add someone's email address. That address can then create an account, and nobody else can. People can also ask from the form on the homepage. Each request emails the owner and shows at the top of the same page, where **Approve** turns it into an invite and emails the sign-up link, and **Dismiss** deletes it. The page also counts the people with iPhones who asked, toward the 10 needed before TestFlight. Once 20 testers have signed up (`TESTER_LIMIT` in `src/lib/betaSpots.ts`), the homepage form becomes a waitlist: requests are saved and approved the same way, oldest first, and you can still let anyone in. A tester is an account with a confirmed email, not counting the owner or the demo account. If one closes their account, the form goes back to requests. You can copy a sign-up link to send yourself, which opens the create-account form with their address filled in, or have the app email it to them. Removing an invite stops a sign-up that hasn't happened yet. It doesn't touch an account that already exists, so delete that separately if you need to.

One catch with email: Resend's shared test sender (`onboarding@resend.dev`) only delivers to the address on your Resend account. While `RESEND_FROM_EMAIL` uses it, invited people won't get their invite or their verification email, and the Beta invites section says so and hides the email options. Gmail, a verified Resend domain, or Mailpit locally don't have this limit.

The sign-in page offers verification resend and password recovery. Each email endpoint allows one request per client per minute. Reset links expire after 30 minutes, and a successful reset signs out every other session. Keep auth callback URLs out of proxy and hosting logs.

For synthetic testing, use a throwaway database and an owner address at `example.test`. Integration tests need their own empty database too. On a managed database, use the provider's TLS connection string.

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

Run `npm run test:local-release` for a production build against a throwaway in-memory database. It also checks the sign-in and write protections listed in [auth and write protections](auth-and-write-protections.md).
