# Mobile app plan

The phone app is the main Baseline+ product, for iPhone only (Android is on hold). It started on 19 December 2026 as a small companion to the website. On 21 December that turned around: the app is where people use Baseline+ every day, and the website is for importing old data, looking at a big screen and managing the account.

Where things stand: you can create an account, log in, see Today, fill in the check-in, look back at your readings, symptoms and daily totals, change your settings, and sync Apple Health. Sync hasn't run on a real iPhone yet.

## Why an app

The web app can only get Apple Health data from a full export: a zip you make on the phone, move to a computer and upload. A native app can read Apple Health directly through HealthKit, so HRV, resting heart rate, sleep, steps and workouts arrive on their own. That's the main reason for the app. Apple also turns down App Store apps that just wrap a website, so the app needs to do something the site can't.

## What's in it

Done:

- Log in with email and password or with Google, and stay logged in
- Create an account with an invited address, reset a forgotten password, and delete the account (`mobile/src/features/account/`)
- Today: the day's headline, the check-in, and HRV, resting heart rate and sleep against your own usual range
- The daily check-in, with the same questions, starter sets and prompts as the website. Every answer saves as you tap, for today or any earlier day
- Check-ins without a connection. Answers are kept on the phone and sent later (`mobile/src/features/check-in/outbox.ts`)
- Something back for each check-in: one line about your own answers, and how many more check-ins until the app can look for patterns. When a pattern turns up, it gets its own card. It rewards checking in, not training or good scores, and there are no streaks (`mobile/src/features/progress/`, `src/lib/checkInNote.ts`)
- Choosing the check-in's questions: add your own, hide and bring back, change the order, and add starter sets, from the Check-in tab or More > Daily check-in. Questions can be renamed there, and deleted with their answers once they're hidden (`mobile/src/features/choose-questions/`)
- Oura, from More > Connected devices: connecting, syncing and disconnecting. Oura's page opens in the system's log-in window, and its answer comes back through the website's callback address (`mobile/src/features/devices/`). Oura and Garmin also sync when the app opens, at most once an hour
- Settings, on More: account, About you, check-in time and fluid unit, connected devices, plan, and downloading or deleting data. They save through the same code as the website's settings (`mobile/src/app/settings/`)
- Notes for a coach or doctor, on More and off until turned on: one page in the person's own words, with their name, conditions and recent flares only if they add them. The preview and the PDF come from the same code, and the PDF is made on the phone (`mobile/src/features/coach-notes/`)
- Symptoms, a tab with what the website's Symptoms page has: each symptom day by day, your flares, how it went in the days after training, recent sessions, and what lines up with sleep and heart readings. The findings come from `/api/insights`, so both always say the same thing (`mobile/src/features/symptoms/`)
- Gentler workout swaps, from Today: say what you had planned and what's bothering you, and get up to three easier versions, with rest always on the list (`mobile/src/features/swaps/`)
- Your week, from Today or More: the workouts you'd like to do. On a rough day you say what's bothering you, swap today's workout, and see lighter versions of the next two days. Nothing changes until you save, the original can always be brought back, and the week only gets lighter: nothing is added, made longer or moved to another day (`mobile/src/features/week/`, `src/lib/weekPlan.ts`)
- Workouts from the iPhone's own calendars, from Your week: pick the calendars, and the next four weeks fill in and follow along each time Today or Your week opens. The kind and effort are guessed from the title, and a title that doesn't say is asked about. Only the title, day and length are sent, and nothing is written to a calendar (`mobile/src/features/calendar/`). It needs a new build of the app, because calendar access is part of the build
- Trends, a tab with HRV, resting heart rate and sleep over 2 weeks, 6 weeks or 3 months. Each chart shows your usual range as it was on each day, by the same rule as Today, and touching one reads that day on all three (`mobile/src/features/trends/`). It describes the readings and never says whether they're good or what to do
- Steps, Move, Rest and Breathwork, opened from their cards on Today or from Trends: a chart over 2 weeks, 6 weeks or 3 months, and what made up each day (`mobile/src/features/details/`)
- Events, from More: a plan for a race, long ride or other big day, with heat, salt and fluids, medication, rest stops and a way to do less or stop. It shows on Today from a week before, and the last copy stays on the phone for places without a signal. Changing a plan needs a connection. Every word is the person's own, and Baseline+ never suggests an amount (`mobile/src/features/events/`, `src/lib/eventPlans.ts`)
- Apple Health sync: sleep, steps, active energy, mindful minutes, HRV, resting heart rate, high heart rate alerts and workouts with their distance and average heart rate. The last 90 days on connect, then the past week each time the app opens
- A daily check-in reminder, off until you turn it on under More (`mobile/src/features/reminder/`)

Apple Health has no readiness score, so on a day without one the headline says how the day's readings compare with your usual range (`mobile/src/features/today/headline.ts`). When symptoms are up, that comes first. It describes what was measured and never says what to do about it.

Before other people get it:

- Symptoms logged in the Health app, and syncing in the background

Importing export files, connecting Garmin, the profile photo, beta invites and usage counts stay on the website.

## How it's built

- **Expo (React Native, TypeScript).** Same language as the rest of the code, and Android comes from the same codebase.
- **A JSON API on the web app.** The web pages save check-ins through Next.js server actions, which only they can call, so the app uses signed-in JSON routes that read check-in settings, save a day and return today's summary, reusing the logic in `src/lib`. They're described in [api.md](api.md).
- **Better Auth's Expo plugin**, with the app's URL scheme added to trusted origins, so the app can sign in with email and password and keep its session.
- **A hosted web app.** The phone needs a real address to talk to. The site runs at https://baselineplus.app on Vercel's free Hobby plan with the Neon database.

## How Apple Health sync works

The app reads Health on the phone (`mobile/src/features/health/`), turns it into days by the same rules as the export import, and sends them to `/api/apple-health` (see [api.md](api.md)). It only reads, and only while the app is open. The code that does the reading is `apple-health.ts`, the day rules are in `summarize.ts`, and `health-sync.ts` decides when to run.

- iPhone and Watch both count the same walk. Apple's own daily sum counts it once, and sleep and heart readings come from the Watch when it has any.
- Days follow the phone's current time zone. After a flight, the past week is worked out in the new one.
- Apple never tells an app which permissions were refused, so a refused type looks like one with no data.
- "Sync is on" is noted on the phone for each account, and on the server. Turning it off in the app or deleting all data on the website clears the server's, and the next sync notices.

Access to Health needs an entitlement that Apple may not give a free account, so it's a separate build: `npm run ios:health` or `npm run ios:health:device`. `app.config.ts` adds the entitlement. In the normal build everything else works, and connecting says that the build can't read Apple Health.

## How offline check-ins work

Every answer is written to the phone before it's sent. If the server can't be reached, it waits there, also when the app is closed. The app tries again when it opens, when the connection comes back, when a day loads, and once a minute while something is waiting. It can't send while it's closed.

- There's one saver per day (`saver.ts`), used by the open form and by the sending in the background (`outbox.ts`), so the two never send the same day at once.
- Before waiting answers go out, the app reads the day and the questions again. Answers to questions hidden since are dropped, amounts follow a change between litres and ounces, and for a question answered in both places the newer answer stays. That compares the phone's clock with the server's.
- A save whose reply got lost isn't mistaken for a change made on the website, because the phone remembers what it tried to send.
- Unsent answers live in the app's documents folder, one file per account. It's part of the phone's own backups, if those are on. The questions and the last 14 days opened are copied to the cache, to show the form with, and that copy goes when you log out.
- After logging out nothing is sent. Unsent answers wait for the same person to log in on that phone again.

## How the daily reminder works

The phone schedules the reminder itself with `expo-notifications`. Nothing goes through our server or Apple's push service, so it needs no paid account, and the time you pick stays on the phone.

- iOS can't check anything when a repeating notification comes up. So the app schedules the next 14 days one by one, and takes away a day once it has a check-in. Every time the app opens it tops them up.
- That also means someone who doesn't open the app for two weeks stops being reminded until they come back.
- A check-in made on the website only counts once the app has been opened that day. Until then the phone doesn't know about it. A check-in still waiting on the phone to be sent does count.
- It's at most one a day: picking a later time after today's reminder came starts tomorrow.
- Reminders follow the phone's clock, also in another time zone. Logging out clears them, and logging back in brings them back.
- The text says nothing about health or missed days, because it can show on a locked screen.

`app.json` sets `enableRemoteNotifications` to `false`. Without that, the package asks for Apple's push entitlement, which a free account can't sign.

The website has its own reminder, which isn't switched on yet ([how-it-works.md](how-it-works.md)). The two don't know about each other's times, so someone who turns on both on one iPhone gets two on a day without a check-in.

## How workout swaps work

**Not up to your workout?** on Today opens a screen with two questions: what was planned, and what's bothering you. The answer comes from a fixed list of 13 easy sessions in `mobile/src/features/swaps/swaps.ts`. Nothing picked is sent or saved, and it works without a connection. The one thing it reads is whether About you has ME/CFS and Long COVID ticked.

- Each thing that can be bothering someone rules sessions out. Dizziness leaves only sitting or lying down indoors, joint pain leaves out anything that jolts, and so on. What's left is shown closest to the plan first.
- A swap keeps the planned length where that's reasonable, so nobody loses a workout they could have had. It's never longer or harder than the plan.

  | Picked | Length |
  | --- | --- |
  | Heat, joint pain or stomach trouble, alone or two together | As planned |
  | Dizziness | Up to 30 minutes, about where the POTS programme in the source starts |
  | Very tired, wheezy or headache | Half |
  | Two of those three, or three or more things of any kind | A third |
  | Anything, with ME/CFS and Long COVID ticked in About you | At most half |
  | In a crash | Rest only |

- Chair yoga, seated strength and lying-down stretching stop at 30 minutes whatever was planned.
- Rest is always offered. It comes first when the swaps are shorter, after them when they aren't, and it's the only card in a crash.
- The tests go through every combination, and check the wording against `src/lib/research/wording.ts`.

Each reason links to its source. The sources support the direction, such as sitting instead of standing with POTS, but the lengths are our own pick. No clinician has reviewed the list, and the screen says so. That review comes before testers get the app ([testflight.md](testflight.md)).

## How the app signs in

The server side is in place. `src/lib/auth.ts` loads Better Auth's Expo plugin (`@better-auth/expo`) and trusts the app's URL scheme, `baselineplus://`, alongside the website (the list lives in `src/lib/authOrigins.ts`).

A phone app's requests don't carry an `Origin` header the way a browser's do, so the Expo client sends `expo-origin: baselineplus://` instead and the plugin checks that against the trusted list. Anything else, like another app's scheme, is turned away. Expo Go addresses (`exp://...`) are only trusted when the server runs in development.

On the phone, the client stores the session cookie in the iOS Keychain (through `expo-secure-store`) and sends it back on every request, so the app stays signed in for the same 7 days as the website. Signing out ends the session on the server too. For the app's own API calls (check-ins, today), it reads the cookie with `authClient.getCookie()`, sends it in a `Cookie` header and sets `credentials: "omit"`.

The app needs `better-auth`, `@better-auth/expo`, `expo-secure-store` and `expo-network`, on the same Better Auth version as the website:

```ts
import { createAuthClient } from "better-auth/react";
import { expoClient } from "@better-auth/expo/client";
import * as SecureStore from "expo-secure-store";

export const authClient = createAuthClient({
  baseURL: process.env.EXPO_PUBLIC_API_URL ?? "https://baselineplus.app",
  plugins: [
    expoClient({ scheme: "baselineplus", storagePrefix: "baselineplus", storage: SecureStore }),
  ],
});
```

`npm run test:app-sign-in` builds the site, signs in the way the app does and checks that the session holds, that other schemes are refused and that signing out works. It runs in CI. It also deletes the account from the app, and starts a Google sign-in and checks that only this app can get the answer; the database tests cover the rest of that trip with a stand-in for Google.

### Creating, recovering and deleting an account

**Create an account** follows the website's rules: only invited addresses get one, and an address without an invite sees the same "Check your email" as everyone else. The link in the email opens `/verified` on the website, which says to go back to the app. The app keeps the password in memory while it waits, and logs in when you come back or tap **I've opened the link**. If iOS closed the app in the meantime, you log in by hand.

**Forgot password?** sends the usual reset email. Its link opens `/recover?from=app`, where you choose the new password, and then you log in to the app with it.

Neither link opens the app directly. The app only has a `baselineplus://` address, and iOS lets any other app claim the same one, so a link like that could hand someone's session or reset key to the wrong app. Universal links fix that, but they need the paid Apple membership.

**Delete account**, under More > Account, asks for the password and for DELETE to be typed. It uses the same server check as the website, then clears the notes and check-ins the phone kept for that account, sent or not (`forget-account.ts`). Anything new the app stores per account needs adding there.

### Google

**Continue with Google** opens Google in iOS's own log-in window and comes back to the app through `baselineplus://`. It uses the website's Google client and callback address, so there's nothing extra to set up. The rules are the website's too: Google never creates an account, and you link it first on the website under Settings > Account.

The app can't tell "closed the window" from "this Google account isn't linked", because both come back without a session. One message covers both.

### Apple

Sign in with Apple isn't built. Apple's [capability list](https://developer.apple.com/help/account/reference/supported-capabilities-ios/) only gives it to paid Apple Developer Program members (checked 22 December 2026), so with a free account Xcode won't sign an app that has it, and there's no way to try it.

It has to be in place before the App Store, though. [Guideline 4.8](https://developer.apple.com/app-store/review/guidelines/#login-services) says an app that offers Google must also offer a log-in service that collects only name and email, lets people hide their email address and doesn't track them for ads. The membership that TestFlight needs covers it, so it costs nothing extra. When the membership is active:

1. Turn on Sign in with Apple for `app.baselineplus.mobile`, and make a key for it.
2. In the app, add `expo-apple-authentication`, set `ios.usesAppleSignIn` and show Apple's own button.
3. On the server, add the `apple` provider with `appBundleIdentifier`, and let `/sign-in/social` and `/link-social` take an Apple ID token. `src/lib/auth.ts` refuses every ID token today, and its linking and unlinking checks only know Google.
4. Decide how an account gets linked when someone hides their email. Linking needs the same address on both sides today, and Apple's private addresses never match.
5. When someone deletes their account, tell Apple to revoke its tokens.

## Keeping it free for as long as possible

Nothing beyond the domain gets paid for until it has to be.

| Step | Cost | When |
| --- | --- | --- |
| Build on a Mac with Xcode (`npm run ios`) | Free | From the start |
| Test in the iOS Simulator, including HealthKit with sample data | Free | From the start |
| Install on your own iPhone with a free Apple account | Free (installs expire after 7 days and get re-run from Xcode) | From the start |
| Apple Developer Program, for TestFlight and the App Store | 99 USD a year | Once 10 people with iPhones have asked for access |

Expo's cloud builds aren't needed: building locally on the Mac covers it, and cloud builds for iPhone need the paid Apple account anyway. Apple's [capability list](https://developer.apple.com/help/account/reference/supported-capabilities-ios/) says a free account can sign an app that reads Apple Health, though some developers report Xcode refusing. `npm run ios:health:device` on the owner's Mac settles it. If Apple refuses, sync is tested in the Simulator until TestFlight.

## Order

1. Put the web app online (done)
2. Privacy policy page, which App Store and Play review both ask for (done)
3. JSON API and app sign-in on the server (done)
4. App shell, log-in, Today, the check-in, Apple Health sync, Trends, Symptoms and the daily totals (done)
5. TestFlight build on the owner's iPhone, then for beta testers ([testflight.md](testflight.md))

Android is on hold (22 December 2026).

The invite beta waits for step 5.
