# Baseline+

Baseline+ is a web app and an early iPhone app that put training, sleep and daily symptoms in one place, so you can see how they line up over weeks. I built it around training with a chronic illness, where the effect of a hard session can show up days later.

**[Open the sample dashboard](https://baselineplus.app/demo)**. There's no sign-up, and the data is made up. Real accounts are by invitation.

![The sample dashboard, with a readiness card, daily totals and training by sport](docs/images/dashboard.png)

## What it does

- Imports Apple Health, Garmin, Strava and Oura exports.
- Takes a short daily check-in: energy, soreness and any symptoms you choose to track.
- Shows what tends to happen to each symptom in the three days after a harder session.
- Looks for symptoms that move with sleep, heart rate variability or resting heart rate, and says so when nothing stands out.

**Not finished:** automatic Oura and Garmin sync is built but hasn't run on real accounts yet, the Garmin, Strava and Oura importers have only been tested on made-up files, and the iPhone app is still early.

It's not a medical device and doesn't give medical advice.

![The symptoms panel, showing symptoms by day, the days after training and a pattern with heart rate variability](docs/images/patterns.png)

## How it's built

```mermaid
flowchart LR
  web["Website<br/>Next.js, React"] --> api
  phone["iPhone app<br/>Expo, React Native"] --> api
  devices["Oura and Garmin"] --> api
  api["Server<br/>Next.js, Better Auth"] --> analysis["Analysis<br/>plain TypeScript"]
  api --> db[("PostgreSQL")]
```

It's TypeScript throughout, hosted on Vercel with a Neon database. Everything but the domain runs on free plans.

## Three decisions worth explaining

**Every pattern has to beat luck.** Compare enough symptoms with enough readings and something will always seem to match. So the analysis slides the readings along the calendar and repeats every comparison, and it only keeps a pattern that mismatched dates rarely produce. A test bench of simulated people with known answers measures how often it gets this wrong, and the tests fail if a change makes it worse. There's a known weakness: a flare can move symptoms and readings together, and that still counts as a pattern. The code is in [`src/lib/analysis`](src/lib/analysis).

**Health exports are read in the browser.** An Apple Health export holds years of detailed records, and the app only needs daily totals and a few details like symptoms and workouts. Reading the file on your own device keeps the raw export off the server. The cost is more work in the browser, including sorting out an iPhone and a Watch that both counted the same walk.

**Blank and zero are different.** A day with no recorded sleep isn't a day with zero sleep. Missing values stay blank from import to chart and are left out of averages. That makes many of the queries and types more awkward, but the numbers stay honest.

## How I used AI

I built this with Claude Code, and it wrote much of the code, which is why Claude shows up on so many commits. I decide what gets built, make the product and design calls, and merge every change through a pull request.

## Running it

You'll need Node 22.12 or newer, `psql` and a PostgreSQL database. The database, auth secret and migrations are covered step by step in [Setup and development](docs/setup.md). After that:

```bash
npm ci
npm run dev
```

`npm test` runs the unit tests and doesn't need a database. Pull requests also get database tests, a production build check and a smoke test on a staging site.

## More

- [How it works in detail](docs/how-it-works.md): data model, imports, device sync and sign-in
- [How flares are found](docs/flares.md), and why the app rarely predicts them
- [Live site and staging](docs/live-site-and-staging.md)
- [Auth and write protections](docs/auth-and-write-protections.md)
- [iPhone app](mobile/README.md), its [plan](docs/mobile-app.md) and the [API it uses](docs/api.md)
- [User guide](docs/guide/README.md)
- [When the site is down](docs/when-the-site-is-down.md) and [restoring the database](docs/restoring-the-database.md)
- Earlier decisions and checks: [dates and metrics](docs/metric-date-contract.md), [product decisions](docs/ready-task-decisions.md) and [private build checks](docs/private-build-acceptance.md)

Baseline+ grew out of an earlier prototype called Baseline.
