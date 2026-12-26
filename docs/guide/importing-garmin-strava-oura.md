# Importing from Garmin, Strava and Oura

Each of these services lets you download everything it has on you as a file. Baseline+ reads that file in your browser and only sends the daily totals, the same way the Apple Health import works. If you'd rather have new days arrive by themselves, see [Syncing Oura and Garmin](connected-devices.md). A file is still the way to bring in years of history.

You don't need a paid plan with any of them, and nothing stays connected afterwards: to bring in newer data, download a fresh export and import it again.

Go to **Import** and pick the service at the top of the page. Each one has a four-step picture guide showing where to click. For Oura, the page offers to connect it directly first, and the file import is under **Import an Oura export file instead**.

## Getting the export

**Garmin.** On a computer, open garmin.com/account/datamanagement and sign in. Choose Export Your Data, then Request Data Export. Garmin emails a download link, usually within a day or two (big accounts can take longer). The zip can be several gigabytes. Drop it on the page as it is, or the folder you get when you open it.

**Strava.** On strava.com, open Settings, then My Account. Under Download your account, choose Get Started, then Request download. This only works on the website, not in the app. The link usually arrives within a few hours. Drop the zip, or just the `activities.csv` inside it.

**Oura.** Sign in at membership.ouraring.com in a browser and choose Export data, then Request your data. Oura emails you when it's ready, which can take up to 10 days. Download it from the same page and drop the zip, or the CSV files inside it. This works even if your membership has ended.

## What each one brings in

| | Steps | Move | Sleep | Breathwork | HRV and resting heart rate |
| --- | --- | --- | --- | --- | --- |
| Garmin | Daily total | Active calories | Deep, light and REM | Breathwork and meditation activities | Overnight HRV, resting heart rate |
| Strava | | Calories from workouts | | | |
| Oura | Daily total | Active calories | Total sleep, naps included | Breathing and meditation sessions | From your main sleep each night |

Sleep is counted toward the day you woke up, like Apple Health.

Strava only knows about workouts, so a Strava day's Move is the sum of that day's workouts, not an all-day number. The workouts show up as the breakdown on the Move page. Workouts without calories in Strava aren't counted, and the preview says how many there were. Workouts are filed under the day they started in your computer's current time zone.

Garmin and Oura measure HRV a different way from Apple Health (RMSSD instead of SDNN), and the numbers run higher. Baseline+ keeps the two apart, and the check-in questions compare HRV with one kind only, whichever you have more of.

## Using more than one source

You can import from as many as you like. Days you haven't saved yet are added. On days you already have, only blank totals get filled in, so a number from one source is never replaced by another. For example, if Apple Health gave you steps but no sleep, an Oura import adds the sleep and leaves the steps alone. Days you corrected by hand in the journal aren't touched.

Heart readings work differently: the most recent import wins for each day.

## If something looks off

None of these services document their export files, so the importers follow what real exports look like today. If an import finds nothing, or the numbers don't match what the service's app shows, the export may have changed. The page tells you which files it was looking for.
