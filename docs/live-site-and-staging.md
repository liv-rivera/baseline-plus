# The live site and staging

How production, staging and local copies are set up, and what runs on each pull request.

There are three copies of the app, each with its own Neon database branch:

| | Address | Database |
|---|---|---|
| Production | https://baselineplus.app (deploys from `main`) | Neon `production` branch, real data |
| Staging | A Vercel preview for every pull request and branch | Neon `staging` branch, demo data only |
| Your laptop | http://localhost:3000 | Neon `dev` branch, a copy of production you can break |

Everything runs on free plans: Vercel Hobby and Neon's free tier. The domain is registered with Cloudflare, which also handles DNS. `vercel.json` pins the server code to Portland (`pdx1`) so it sits next to the database in us-west-2, and only `main` deploys to production.

**Production** settings live in the Vercel project (Production environment), not in the repo. They match `.env.example`, except that `DATABASE_URL` uses Neon's pooled connection string (the host has `-pooler` in it), `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` are `https://baselineplus.app`, and `BETTER_AUTH_SECRET` is its own value. Google sign-in is turned on in production, with the Google client's callback set to `https://baselineplus.app/api/auth/callback/google`.

Vercel doesn't run migrations, so apply a pull request's migration to the production branch yourself before you merge it. Because `.env.local` points at `dev`, set `DATABASE_URL` to the production branch's connection string for that one command (for example `DATABASE_URL='<production url>' npm run db:migrate:...`), then merge. If the site misbehaves after a deploy, [When the site is down](when-the-site-is-down.md) covers the health page at `/api/health`, rolling back in Vercel and reading the logs.

**Staging.** Vercel builds a preview of every pull request. Previews use the Preview settings in Vercel, which point at the staging database and leave `BETTER_AUTH_URL` unset (each preview works out its own address; see `src/lib/appUrl.ts`). Google sign-in is off there. When a preview of a pull request that's ready for review is up (drafts and branches without a PR are skipped to save Actions minutes), the **Staging** workflow wipes the staging database, rebuilds it with that commit's migrations and the demo seed, and runs `e2e/staging-smoke.spec.ts` against the preview: public pages, demo login, saving a day and a check-in, and signing out. The result shows up as a check on the pull request. Preview sites sit behind Vercel's login, so open them while signed in to Vercel; the tests get through with Vercel's automation bypass secret.

**Checks on pull requests.** The **CI** workflow runs **Checks** (lint, type check, unit and database tests) on every push to a PR, and **Release checks** (the production-build checks and the private account rehearsal) once the PR is ready for review, so open work-in-progress PRs as drafts. **Mobile app** runs only when `mobile/` changes, and PRs that only touch docs or Markdown skip the work. Nothing runs on pushes to `main`, since a PR must be up to date with `main` before it merges; run CI by hand from the Actions tab when you want a full pass. Vercel also skips building commits that only change docs, Markdown or `mobile/`. This keeps the repo well under GitHub Free's 2,000 Actions minutes a month if it goes private.

The workflow needs three repository secrets: `STAGING_DATABASE_URL` (the staging branch's pooled connection string), `STAGING_DEMO_PASSWORD` (the demo account's password on staging, 12+ characters) and `VERCEL_AUTOMATION_BYPASS_SECRET`. To rebuild staging by hand: `STAGING_DATABASE_URL=... BASELINE_DEMO_PASSWORD=... npm run staging:reset`. The reset refuses to touch a database with any account other than the demo account, so it can't wipe production by mistake.
