# Restoring the database

The owner's database runs on Neon's free plan. Baseline+ doesn't make its own backups. Neon keeps a restore history instead: up to 6 hours of changes (capped at 1 GB of changes per project). Free projects get one manual snapshot and no scheduled backups. So you can rewind the database to any moment in the last 6 hours, and anything older than that is gone.

That also means a deleted record can be recovered for up to 6 hours after it's deleted, and then it can't. Settings > Data & privacy and the [data and privacy guide](guide/your-data-and-privacy.md) tell users the same thing.

Use this page when something went wrong in the last few hours, such as a bad import, a wrong migration, or a delete you didn't mean.

## Before you restore

1. Stop making changes. Close any tab with Baseline+ open, and stop `npm run dev` if it's running against the real database.
2. Work out the restore point: a time just before the mistake. Neon asks for it in your own time zone in the console.
3. Write down anything people deleted on purpose after that time: an account deleted with **Delete my account**, a **Delete all data**, a cleared day. The restore brings those records back, so you'll redo them afterwards. For a personal build this is usually nothing.

## Restore in the Neon console

1. Open [console.neon.tech](https://console.neon.tech) and pick the Baseline+ project.
2. Go to **Branches**, open the main branch (the one `DATABASE_URL` points at), and choose **Backup & Restore**.
3. Choose **Restore from history**. On the **From history** tab, pick the date and time from step 2 above.
4. If you're not sure about the time, use **Time Travel Assist** on the same screen first. It runs a read-only query against that moment. For example, `SELECT count(*) FROM daily_metrics;` shows how many days were saved then.
5. Choose **Next**, then **Restore**.

Neon rewinds the branch in place. The connection string doesn't change, so `.env.local` stays the same. Connections drop for a moment. Neon also keeps the state from just before the restore as a new branch named like `main_old_2026-11-28T...`, in case you need to undo the restore.

## After the restore

Run these on Liv's Mac from the repository folder. Load the settings first:

```bash
set -a; source .env.local; set +a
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

4. **Delete the `_old_` branch** in the Neon console once you're happy. It holds the data from before the restore, including anything that was deleted, so don't keep it longer than you need.

## Going back to an earlier version of the app

If the problem came from new code rather than bad data, run the previous version against the same database. Pick a commit that already includes every migration the database has had (look in `database/migrations/` at that commit). Older code may not understand data written by a migration it doesn't know about.

```bash
git log --oneline -5          # find the last good commit
git checkout <commit>
npm ci && npm run dev
```

When it's fixed on `main`, `git checkout main` brings you back. Don't undo a migration by hand.

## Practising without real data

`npm run test:private-rehearsal` runs the whole backup, delete, restore and reconcile drill against throwaway PostgreSQL databases with made-up accounts. CI runs the same checks against PostgreSQL 16. See [private build acceptance](private-build-acceptance.md).
