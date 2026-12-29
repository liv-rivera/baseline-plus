# Phone app API

These routes are for the phone app, and the check-in ones also serve the dashboard's quick check-in. They return JSON and use the same sign-in as the website: the app sends the Better Auth session cookie, and every route only reads or changes the signed-in person's own records. The web journal still saves through its server actions, and both paths go through the same code in `src/lib/checkIns.ts`, so the rules are identical.

Every response is marked `Cache-Control: private, no-store`. Errors come back as `{ "error": "message" }`, with a message that's fine to show to the person.

| Status | Meaning |
| --- | --- |
| 401 | Not signed in, or the session expired |
| 400 | Bad date or body, or an answer that fails validation (the message names the field) |
| 404 | That check-in question doesn't exist |
| 409 | The day changed since it was read, or a field changed since the form was loaded: read again and retry. From `/api/apple-health`, the sync is off |
| 413 | More than 1 MB sent at once |
| 415 | A write that wasn't sent as `application/json` |
| 503 | The database couldn't be reached |

Dates are always the person's local calendar date, `YYYY-MM-DD`.

## GET /api/check-ins/settings

What the app needs to draw the check-in form.

```json
{
  "checkInTime": "evening",
  "fluidUnit": "L",
  "fields": [
    { "id": "…", "label": "Energy", "kind": "score", "scoreLabels": ["…5 descriptions…"], "unit": null,
      "goal": null, "position": 0, "systemKey": "energy", "preset": null, "promptMetrics": ["hrv"], "retired": false }
  ],
  "recentTags": ["travel"],
  "faces": ["😞", "😐", "🙂", "😃"],
  "fluidRanges": { "L": [{ "from": 0, "label": "Under 1 L" }, "…4 in all"], "oz": [{ "from": 0, "label": "Under 32 oz" }, "…4 in all"] },
  "limits": { "label": 40, "scoreLabel": 80, "unit": 12, "tags": 20, "tag": 30, "note": 240, "number": 999999.99 }
}
```

`fields` lists the active fields in form order. `goal` is the person's own daily goal for a fluid, in `unit`, or null. It's only for showing back to them. Field kinds and the values they take:

| kind | value |
| --- | --- |
| `score` | 1 to 5 |
| `faces` | 1 to 4 (the four faces, in order) |
| `yes_no` | `true` or `false` |
| `number` | 0 to 999999.99, up to two decimals, in the field's `unit`. Fields in `L` or `oz` also take a range, below |
| `notes` | `{ "tags": ["…"], "note": "…" }` |

A number field measured in `L` or `oz` can be answered with an exact number or with one of the four `fluidRanges` for its unit, sent as `{ "range": 2 }` (1 to 4, in order). If both are sent, as `{ "number": 40, "range": 1 }`, the number is kept and the range is ignored. Send the unit that was on screen with a number, as `{ "number": 1.5, "unit": "L" }`, and it's converted if the field has been switched to the other unit since. Without `unit` the number is read in the field's current unit. A saved range comes back as `{ "kind": "range", "range": 2 }`, and a saved number as `{ "kind": "number", "number": 40 }`. A range is never turned into a number.

## GET /api/check-ins/fields

What the app's Check-in questions screen shows.

```json
{
  "fields": [{ "id": "…", "label": "Energy", "kind": "score", "…": "…" }],
  "hidden": [{ "id": "…", "label": "Soreness", "kind": "score", "…": "…" }],
  "starterSets": [{ "id": "migraine", "name": "Migraine and headache", "description": "For migraine and …", "adds": ["Headache", "Nausea"] }],
  "faces": ["😞", "😐", "🙂", "😃"],
  "limits": { "label": 40, "scoreLabel": 80, "unit": 12 }
}
```

`fields` are the questions on the check-in, in order. Hidden ones keep their answers. `starterSets` leaves out sets with nothing left to add, and `adds` names what each would put on the check-in.

The changes below all answer with the same shape plus a `message` to show, such as "Added Nausea.":

| Request | Body | What it does |
| --- | --- | --- |
| `POST /api/check-ins/fields` | `{ "label": "Water", "kind": "number", "unit": "cups" }` | Adds a question (201). `kind` is any except `notes`, and `unit` only counts for numbers |
| `PUT /api/check-ins/fields` | `{ "order": ["<field id>", "…"] }` | Sets the order. It has to name every question on the check-in once, or it's a 409: read again |
| `PUT /api/check-ins/fields/{id}` | `{ "hidden": true }` | Hides a question, or shows it again with `false`. 404 when it doesn't exist |
| `PUT /api/check-ins/fields/{id}` | `{ "label": "Salt", "scoreLabels": ["…"] }` | Renames a question, changes what its scores or faces mean, or both |
| `PUT /api/check-ins/fields/{id}` | `{ "goal": 64, "unit": "oz" }` | Sets an optional daily goal on a fluid question, or removes it with `null`. `unit` is the one on screen, and the goal is converted if the question has switched. Can go with a new `label` |
| `DELETE /api/check-ins/fields/{id}` | none | Deletes a question and all its answers. Energy, Soreness and Notes answer 400: they can only be hidden |
| `POST /api/check-ins/starter-sets` | `{ "id": "migraine" }` | Adds the set's missing questions. One that was hidden comes back with its answers |

`GET /api/check-ins/fields/{id}` answers `{ "answerDays": 38 }`, to show before deleting.

## Settings

The rest of the app's settings screens. Every change answers with a `message` to show.

| Request | Body | What it does |
| --- | --- | --- |
| `PUT /api/check-ins/settings` | `{ "checkInTime": "morning" }` or `{ "fluidUnit": "oz" }` | Saves one setting. A new fluid unit converts saved amounts |
| `GET /api/about-you` | | `answers`, the `choices` for each question and `limits` |
| `PUT /api/about-you` | the whole `answers` object | Saves it. A missing answer is a 400, never taken as cleared |
| `GET /api/coach-notes` | | The `notes` for a coach or doctor, and the `conditions`, recent `flares` and `asOf` that can be added. Those are empty while the notes are off |
| `PUT /api/coach-notes` | the whole `notes` object | Saves it, or turns it on or off with `on`. Answers like the GET. The app makes the page, so there's no way to fetch or send a finished one |
| `GET /api/connections` | | Connected services with `needsReconnect`, `lastSyncedAt` and `problem`, and whether Oura can be connected |
| `POST /api/connections/{provider}` | | Syncs `oura` or `garmin` now. `ok` is false when the service refused, and `message` says why |
| `DELETE /api/connections/{provider}` | | Disconnects it. Its days stay |
| `POST /api/connections/oura/app` | | Starts connecting Oura: the `url` to approve it at, and a `flow` to keep |
| `PUT /api/connections/oura/app` | `{ "flow": "…", "state": "…", "code": "…" }` | Finishes it with what Oura sent back. Then sync `oura` once |
| `POST /api/connections/sync` | | For when the app opens. Syncs each service that hasn't synced in the last hour, and lists what changed |
| `GET`/`PUT /api/usage/choice` | `{ "on": false }` | Reads or changes whether usage is counted |
| `DELETE /api/records` | `{ "confirm": "DELETE" }` | Deletes all records and keeps the account |
| `GET /api/plan` | | The current plan |

Name, password, Google and other devices go through Better Auth.

## Weekly plan

The workouts someone means to do, and lighter versions for a rough day. Every call takes `?from=YYYY-MM-DD`, the first day to send, and answers with 14 days of `workouts` from it, `crashProne` (they said they have ME/CFS or Long COVID) and `limits`. Changes add a `message`.

| Request | Body | What it does |
| --- | --- | --- |
| `GET /api/week` | | Reads the plan |
| `POST /api/week/workouts` | `{ "date": "2026-12-31", "activity": "ride", "name": "Hilly ride", "minutes": 60, "hard": true }` | Adds one (201). At most 6 a day |
| `PUT /api/week/workouts/{id}` | the same, whole | Changes it. A lighter version stays only while it still fits |
| `DELETE /api/week/workouts/{id}` | | Removes it |
| `PUT /api/week/changes` | `{ "changes": [{ "id": "...", "lighter": { "title": "Easy, flat ride", "minutes": 45 } }] }` | Saves lighter versions, all or none. 0 minutes is rest, and `null` brings the original back. `done` marks one done. Answers 409 if a workout is gone or a change would make one longer |
| `POST /api/week/copy` | | Fills an empty week from the seven days before `from`, as first planned. Workouts from a calendar aren't copied |
| `PUT /api/week/calendar` | | Turns on the sync with a calendar on the iPhone |
| `POST /api/week/calendar` | `{ "today": "2026-12-29", "workouts": [{ "event": "...", "date": "2026-12-31", ... }] }` | Makes the plan match the calendar from `today` on. Send every workout in the next 28 days, because one that's missing is removed unless it's done. Answers 409 if the sync isn't on |
| `DELETE /api/week/calendar` | | Turns it off. `from` is today here, and the calendar's workouts come off from that day, except those done |

A workout with `calendar: true` came from the calendar. What someone changes in the app stays until the calendar entry itself changes, and one they remove stays away (`src/lib/weekCalendar.ts`).

The symptoms someone picks stay on the phone and are never sent.

## Events

Plans for a race, long ride or other event.

| Request | Body | What it does |
| --- | --- | --- |
| `GET /api/events` | | Every event, soonest first, and what the form asks |
| `POST /api/events` | `{ "name": "Harbour 10K", "date": "2027-05-02", "startTime": "08:30", "place": "", "plan": { "heat": "Ice towel\nShade by the tent" } }` | Adds one (201). `startTime` can be `null`. At most 200 per person |
| `PUT /api/events/{id}` | the same, whole | Changes it. The last save wins |
| `PUT /api/events/{id}/review` | `{ "outcome": "sat_out", "nextTime": "" }` | Says how it went, before or after the day. `null` takes the outcome back |
| `DELETE /api/events/{id}` | | Deletes it |

Each one answers with `events`, `parts` (the parts of a plan, with a `hint` and an `example`), `outcomes`, `safetyNote` and `limits`, and changes add a `message`. `plan` goes from a part's `id` to text with one point per line. The parts and their wording are in `src/lib/eventPlans.ts`. They ask questions and never suggest an amount of salt, fluid or medication.

## GET /api/check-ins/{date}

```json
{
  "date": "2026-12-19",
  "checkIn": { "date": "2026-12-19", "revision": "…", "updatedAt": "2026-12-19T20:15:00.000Z", "answers": { "<field id>": { "kind": "score", "score": 3 } } },
  "prompts": []
}
```

`checkIn` is `null` when nothing has been saved for that day. `updatedAt` is when any of its answers last changed. The app compares it with the time of an answer given offline, so the newer one stays. `answers` can include fields that have since been hidden. `prompts` holds up to two questions linked to HRV, resting heart rate or sleep, only for today or yesterday, exactly like the web form (each has `fieldId`, `text` and the numbers behind the "Why?" details).

## PUT /api/check-ins/{date}

```json
{ "answers": { "<field id>": 4, "<notes field id>": { "tags": ["travel"], "note": "Long day" } }, "revision": "…" }
```

- Leave `revision` out to create the day (201). To edit, send the `revision` from your last read (200). A missing or old revision on an existing day gets a 409, so an edit made somewhere else is never overwritten.
- A field sent as `null` or `""` clears that answer. A field left out isn't touched.
- At least one answer has to remain. To remove the whole day, use DELETE.
- The response is `{ "date": "…", "revision": "…" }`. Keep the new revision for the next edit.

## DELETE /api/check-ins/{date}?revision=…

Removes the day's check-in and all its answers. Needs the current revision; answers 409 if the day changed or was already cleared.

## GET /api/check-ins/progress?date=YYYY-MM-DD

What the app gives back after a check-in: a line about the day, and how close the first pattern is. Send the phone's local date. Read it again once a save has gone through.

```json
{
  "date": "2026-12-21",
  "checkIns": 19,
  "note": { "kind": "steadier", "text": "Energy has been steadier over the past 7 days than the week before." },
  "patterns": {
    "status": "collecting", "days": 18, "needsDays": 28, "windowDays": 90, "dateCounts": true,
    "readingDays": 16, "needsReadingDays": 12,
    "found": [], "evidenceLink": "/research#morning-readings"
  }
}
```

- `checkIns` is every day with a check-in, ever. There's no streak, and gaps are never mentioned.
- `note` is `null` when the date has no check-in. `kind` is `hard_day`, `steadier`, `easier`, `best`, `better`, `usual` or `count`. The rules are in `src/lib/checkInNote.ts`: it describes the person's own answers, never says to do more, and on a hard day it only says thanks. The text is written for today, so show the count instead for an earlier day.
- `patterns` is about the comparison with sleep, HRV and resting heart rate, the same as `linesUp` in `/api/insights`. `days` counts days with a 1-to-5 score in the last `windowDays`, so it can go down after a long gap. `dateCounts` says whether the date is one of them.
- `readingDays` counts the days that also have a sleep or heart reading. Below `needsReadingDays`, a pattern can't show up however many check-ins there are.
- `found` has the patterns, clearest first. The app announces each one once per phone.

## GET /api/today?date=YYYY-MM-DD

The summary for the app's today screen. Send the phone's local date; without it the server's UTC date is used, which can be a day off.

```json
{
  "date": "2026-12-19",
  "latestMetricsDate": "2026-12-18",
  "metrics": { "steps": 8123, "moveCalories": 410, "restMinutes": 445, "breatheMinutes": 10, "readinessScore": 74, "source": "apple_health" },
  "readiness": { "tone": "good", "headline": "Ready to train", "detail": "3 points above your 28-day median.", "versusMedian": 3, "score": 74 },
  "vitals": {
    "hrv": { "value": 48, "status": "usual", "low": 41, "high": 58 },
    "restingHeartRate": { "value": 61, "status": "above", "low": 54, "high": 59 },
    "sleepMinutes": null
  },
  "checkIn": { "date": "2026-12-19", "revision": "…", "answers": {}, "summary": "Energy 4/5 · Dizziness 2/5" },
  "prompts": []
}
```

- `metrics` is `null` when the day has no totals yet. `latestMetricsDate` says how recent the newest totals are.
- `readiness` is the same line the dashboard shows at the top. `tone` is `good`, `steady`, `low` or `none` (no score that day).
- Each vital is `null` when there's no reading for the day. `status` compares it with the middle 80% of the 28 days before (`low` to `high`), and is `unknown` with fewer than 14 days to compare against. Sleep is in minutes, from Apple Health, Garmin or Oura. HRV is SDNN (Apple Health) or RMSSD (Garmin, Oura), whichever has more days in the window.
- Only records up to `date` count, so asking about an earlier day shows what that day looked like then.

## PUT and DELETE /api/apple-health

PUT turns Apple Health sync on for the account, and DELETE turns it off. Days already saved stay. "Delete all data" on the website turns it off too.

## POST /api/apple-health

Saves what the app read from Apple Health on the phone. All three lists are required and can be empty.

```json
{
  "days": [{ "date": "2026-12-19", "steps": 8123, "moveCalories": 410, "restMinutes": 445, "breatheMinutes": null }],
  "vitals": [{ "date": "2026-12-19", "hrv": 48.2, "restingHeartRate": 61, "highHeartRateAlerts": 1 }],
  "workouts": [{ "date": "2026-12-19", "startedAt": "2026-12-19T17:00:00.000Z", "name": "Run", "minutes": 42, "distanceMeters": 6400, "averageHeartRate": 151.3 }]
}
```

- Send `null` for a total Apple Health didn't have. Leave `highHeartRateAlerts` out when there were none.
- At most 400 days, each once. Everything is saved together or not at all.
- Sending a day again updates the numbers an earlier sync wrote. Totals from another source, days corrected by hand and deleted days are left alone. Another source's heart readings are kept as well.
- Leave out a workout's `distanceMeters` or `averageHeartRate` when Health doesn't have it. Sending it again without them keeps what's saved.
- A workout with the same start and name replaces the saved one, so days also imported from an export file don't double up.
- The answer is `{ "changedDays": 2 }`, or 409 when sync isn't on. The app then stops until the person connects again.

## GET /api/insights

What the server found in the person's own records: the same results as the dashboard's "Symptoms and training" panel. It takes no parameters and covers the 90 days up to the newest check-in, or the last year for flares and the workouts in them.

```json
{
  "asOf": "2026-12-21",
  "afterTraining": {
    "basis": "minutes", "middle": 42,
    "curves": [{ "field": "Dizziness", "bigger": [0.1, 1.2, 0.6, 0.2], "lighter": [0, 0.1, 0, 0], "days": 9, "rise": { "day": 1, "points": 1.1 } }],
    "groups": [{ "label": "Over 42 min", "days": 9, "up": 5 }],
    "sessions": [{ "date": "2026-12-18", "minutes": 50, "name": "Easy run", "effort": null, "result": "up", "fields": ["Dizziness"], "settledAfter": 3 }]
  },
  "linesUp": {
    "status": "ready", "days": 41,
    "insights": [{ "factor": "sleep", "field": "Energy", "text": "After shorter nights, Energy was …", "groups": [{ "label": "Under 7 h", "average": -0.4, "days": 18 }, { "label": "7 h or more", "average": 0.3, "days": 20 }], "strength": 3.6 }]
  },
  "flares": {
    "status": "ready", "days": 41,
    "flares": [{ "start": "2026-12-02", "end": "2026-12-06", "days": 5, "ongoing": false, "marked": true, "fields": ["Dizziness"], "trainedDays": 2 }],
    "usualLength": 5,
    "earlySigns": { "status": "collecting", "flares": 1, "text": "Testing for early signs takes at least 5 past flares. …" }
  },
  "sameEffort": {
    "groups": [{
      "label": "Runs", "gap": 7.8, "clear": true, "flares": 3,
      "text": "At a similar pace, your average heart rate on a run was about 8 bpm higher in a flare than on other days.",
      "workouts": [{ "date": "2026-12-04", "name": "Run", "minutes": 35, "heartRate": 158, "usual": 150.2, "similar": 4 }]
    }]
  },
  "tracksCrashes": false,
  "evidence": {
    "afterTraining": [{ "id": "delayed-symptoms", "finding": "In ME/CFS, symptoms typically get worse …", "strength": "Clinical guideline", "link": "/research#delayed-symptoms" }],
    "linesUp": [{ "id": "morning-readings", "finding": "Lower morning HRV …", "strength": "Weak evidence", "link": "/research#morning-readings" }],
    "flares": [{ "id": "warnings-are-often-wrong", "finding": "A model reading …", "strength": "Weak evidence", "link": "/research#warnings-are-often-wrong" }],
    "sameEffort": [{ "id": "heart-rate-varies", "finding": "When the same short running test …", "strength": "Moderate evidence", "link": "/research#heart-rate-varies" }]
  },
  "needs": { "checkInDays": 28, "biggerDays": 6, "sessionsPerGroup": 4, "usualDays": 10, "pastFlares": 5 }
}
```

- `asOf` is the newest check-in, or `null` when there are none.
- `curves` are average points above or below the 3 days before, for the training day and the 3 days after. `rise` is `null` when nothing stands out. `curves` and `groups` are empty until there are enough days.
- `linesUp.status` is `collecting` until there are `needs.checkInDays` days of check-ins, and then has no `insights` list. An empty list means nothing stood out.
- `flares.flares` is newest first. `marked` means the person marked it themselves, and otherwise it was found from their scores. `earlySigns.status` is `tested` once there are enough past flares, and then has `reliable`, `times`, `followed`, `caught` and `now`. Show `earlySigns.text` as it is: it says how often the signs were wrong. [flares.md](flares.md) has the method.
- `sameEffort.groups` has one entry for each kind of workout with at least 5 in 2 or more flares, and is often empty. Show `text` as it is. Never ask for more workouts in a flare to fill it.
- `evidence` is the published research each analysis rests on. `link` is a path on the website. The entries are in `src/lib/research/library.ts`.
- Show these as what happened, never as a cause, a target or a promise about what comes next. When `tracksCrashes` is true, point to staying within energy limits, as the dashboard does.

## Why the writes are safe from other websites

The writes use PUT, DELETE, or POST with a JSON body. A browser won't send any of them to another site without a CORS preflight, and these routes never approve one, so a page elsewhere can't use someone's cookie to change their check-ins. The session cookie is also `SameSite=Lax`.
