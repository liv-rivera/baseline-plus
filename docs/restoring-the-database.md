# Restoring the database

The live database runs on Neon's free plan. There are two ways back after a mistake:

| When it happened | Use | What you lose |
| --- | --- | --- |
| In the last 6 hours | Neon's restore history (this page) | Only what changed after the moment you pick |
| Up to 14 days ago, or Neon itself is gone | The encrypted daily backup | Everything since that night's backup |

Neon's history holds up to 6 hours of changes, capped at 1 GB per project. The daily backup runs in the separate private repository `liv-rivera/baseline-plus-backups`, whose README has the setup and restore steps. It never runs here, because this repository is public and anyone could download its workflow files.

A deleted record can therefore be recovered for up to 14 days after it's deleted, and then it can't. Settings > Data & privacy and the [data and privacy guide](guide/your-data-and-privacy.md) tell users the same thing.

Use the rest of this page when something went wrong in the last few hours, such as a bad import, a wrong migration, or a delete you didn't mean.

## Before you restore

1. Stop making changes. Close any tab with Baseline+ open, and stop `npm run dev` if it's running against the real database.
2. Work out the restore point: a time just before the mistake. Neon asks for it in your own time zone in the console.
3. Write down anything people deleted on purpose after that time: an account deleted with **Delete my account**, a **Delete all data**, a cleared day. The restore brings those records back, so you'll redo them afterwards. For a personal build this is usually nothing.

## Restore in the Neon console

The Neon project has three branches: `production` (the live site), `staging` (wiped by every preview run) and `dev` (Liv's laptop, since 19 Dec 2026). Restore the branch the mistake happened on, which is almost always `production`.

1. Open [console.neon.tech](https://console.neon.tech), pick the Baseline+ project, and pick the branch in the switcher at the top left.
2. Choose **Backup & Restore**. Turn **Enhanced view** off (top right). The classic screen restores the branch from its own history and is the one these steps follow. The enhanced screen has a **Source branch** box that defaults to a different branch, and restoring from a different branch overwrites yours with that branch's data.
3. On the **From history** tab, set the time from step 2 above. Typing into the timestamp box doesn't work; click it, pick the day in the calendar, then click the time under the calendar and use the arrows. Times are Hawaii time.
4. Check the time first with **Time travel assist** on the same page. It runs a read-only query at that moment. For example, `SELECT count(*) FROM daily_metrics;` shows how many days were saved then.
5. Choose **Proceed**. The pop-up names the branch and the time; check both, then choose **Restore**.

Neon rewinds the branch in place, usually in a few seconds. The connection string doesn't change, so Vercel and `.env.local` stay the same. Connections drop for a moment. Neon also keeps the state from just before the restore as a new branch named like `production_old_2026-12-19 09:02:23 -10:00`, in case you need to undo the restore (restore again, with that branch as the source).

### Before a risky change: take a snapshot

The free plan allows one manual snapshot, and only of `production`. Taking one just before a risky migration (Backup & Restore > **Create snapshot**) gives you a restore point that doesn't expire after 6 hours. Delete it once the change is checked: while it exists, data people delete stays in it, and the privacy guide promises deleted data is gone within 14 days.

## After the restore

Run these on Liv's Mac from the repository folder. `.env.local` points at the `dev` branch, so for a production restore set `DATABASE_URL` to the production connection string (Neon console > **Connect**, branch `production`) instead of loading `.env.local`:

```bash
export DATABASE_URL='<production connection string>'
export PGSSLROOTCERT=system
```

1. **Sign everyone out and cancel old links.** Restored sessions and email links could be older than the restore point, so remove them:

   ```bash
   psql "$DATABASE_URL" -c "DELETE FROM user_sessions; DELETE FROM auth_verifications;"
   ```

2. **Redo deliberate deletions.** Anything from your list in "Before you restore" step 3 needs doing again in the app (Delete all data, clearing a day) or, for an account someone deleted, here. To find accounts that are back but were deleted, compare the account list in both branches. In the Neon console, copy the connection string for the `_old_` branch, then:

   ```bash
   psql "$DATABASE_URL" -Atc "SELECT id FROM users ORDER BY id" > restored.txt
   psql "<old branch connection string>" -Atc "SELECT id FROM users ORDER BY id" > before.txt
   comm -23 restored.txt before.txt
   ```

   Any id that prints belonged to an account that was deleted after the restore point. Remove it (this removes its records too):

   ```bash
   psql "$DATABASE_URL" -c "DELETE FROM users WHERE id = '<id>';"
   ```

   Delete `restored.txt` and `before.txt` when you're done.

3. **Check it worked.** Start the app with `npm run dev`, sign in, and look at the Journal and dashboard around the time of the mistake.

4. **Delete the `_old_` branch** in the Neon console once you're happy (Branches, then the branch's menu, then **Delete**). It holds the data from before the restore, including anything that was deleted, so don't keep it longer than you need. For `production` this works. For `dev` and `staging` it doesn't: restoring a child branch makes the `_old_` branch its parent, and Neon won't delete a branch that has children. It has no compute and costs nothing on the free plan.

## Going back to an earlier version of the app

If the problem came from new code rather than bad data, run the previous version against the same database. Pick a commit that already includes every migration the database has had (look in `database/migrations/` at that commit). Older code may not understand data written by a migration it doesn't know about.

```bash
git log --oneline -5          # find the last good commit
git checkout <commit>
npm ci && npm run dev
```

When it's fixed on `main`, `git checkout main` brings you back. Don't undo a migration by hand.

## Practising the restore

Rehearse on `dev`, never on `production`. It takes about five minutes:

1. In the SQL Editor on `dev`, note a count, e.g. `SELECT count(*) FROM daily_metrics;`, and the time.
2. Wait a minute, then make a "mistake": delete the demo account's days.
   `DELETE FROM daily_metrics WHERE user_id = (SELECT id FROM users WHERE email = 'demo@baseline.example');`
3. Restore `dev` to a time between steps 1 and 2, following the steps above.
4. Run the count from step 1 again. It should match.

Drill log:

| Date | Branch | What was undone | Result |
| --- | --- | --- | --- |
| 19 Dec 2026 | dev | 42 demo-account days deleted at 9:00:10 AM HST | Restored to 8:59:00 AM; Time travel assist showed 42 days first; counts matched afterwards (3 users, 3,150 days, 42 demo days, 34 check-ins). About 2.5 minutes from the delete to a checked restore. Left `dev_old_2026-12-19 09:02:23 -10:00` in place (see step 4 above). |

## Practising without real data

`npm run test:private-rehearsal` runs the whole backup, delete, restore and reconcile drill against throwaway PostgreSQL databases with made-up accounts. CI runs the same checks against PostgreSQL 16. See [private build acceptance](private-build-acceptance.md).
