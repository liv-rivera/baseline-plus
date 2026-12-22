# Mobile app plan

The phone app is the main Baseline+ product, iPhone first and Android after. It started on 19 December 2026 as a small companion to the website. On 21 December that turned around: the app is where people use Baseline+ every day, and the website is for importing old data, looking at a big screen and managing the account.

Where things stand: you can log in, see Today and fill in the check-in. Apple Health sync is next.

## Why an app

The web app can only get Apple Health data from a full export: a zip you make on the phone, move to a computer and upload. A native app can read Apple Health directly through HealthKit, so HRV, resting heart rate, sleep, steps and workouts arrive on their own. That's the main reason for the app. Apple also turns down App Store apps that just wrap a website, so the app needs to do something the site can't.

## What's in it

Done:

- Log in and stay logged in
- Today: the day's headline, the check-in, and HRV, resting heart rate and sleep against your own usual range
- The daily check-in, with the same questions, starter sets and prompts as the website. Every answer saves as you tap, for today or any earlier day

Apple Health has no readiness score, so on a day without one the headline says how the day's readings compare with your usual range (`mobile/src/features/today/headline.ts`). When symptoms are up, that comes first. It describes what was measured and never says what to do about it.

Before the first TestFlight build:

- Apple Health sync, so new days arrive on their own and today's totals keep updating
- Trends: each reading and symptom over time
- Training: recent sessions, and how symptoms went in the days after

Before other people get it:

- Choosing check-in questions and starter sets in the app
- Creating an account, resetting a password and deleting the account in the app. Apple requires in-app deletion for any app that lets people create accounts
- A daily check-in reminder, sent by the phone itself
- Check-ins that work offline and send later

Importing export files, downloading data and beta invites stay on the website.

## How it's built

- **Expo (React Native, TypeScript).** Same language as the rest of the code, and Android comes from the same codebase.
- **A JSON API on the web app.** The web pages save check-ins through Next.js server actions, which only they can call, so the app uses signed-in JSON routes that read check-in settings, save a day and return today's summary, reusing the logic in `src/lib`. They're described in [api.md](api.md).
- **Better Auth's Expo plugin**, with the app's URL scheme added to trusted origins, so the app can sign in with email and password and keep its session.
- **A hosted web app.** The phone needs a real address to talk to. The site runs at https://baselineplus.app on Vercel's free Hobby plan with the Neon database.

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

`npm run test:app-sign-in` builds the site, signs in the way the app does and checks that the session holds, that other schemes are refused and that signing out works. It runs in CI. Sign-up and password reset open the website for now. Google sign-in isn't in the app: accounts that use it also have a password.

## Keeping it free for as long as possible

Nothing beyond the domain gets paid for until it has to be.

| Step | Cost | When |
| --- | --- | --- |
| Build on a Mac with Xcode (`npx expo run:ios`) | Free | From the start |
| Test in the iOS Simulator, including HealthKit with sample data | Free | From the start |
| Install on your own iPhone with a free Apple account | Free (installs expire after 7 days and get re-run from Xcode) | From the start |
| Apple Developer Program, for TestFlight and the App Store | 99 USD a year | Only when the first TestFlight build is ready |
| Android development and the emulator | Free | After the iPhone app |
| Google Play developer account | 25 USD once | Only when Android is ready for Play testing |

Expo's cloud builds aren't needed: building locally on the Mac covers it, and cloud builds for iPhone need the paid Apple account anyway. Whether a free Apple account can sign an app that reads Apple Health isn't settled: sources disagree and Apple's own page doesn't say in text. One build on the owner's Mac answers it. If Apple refuses, sync is tested in the Simulator until TestFlight.

Google Play makes new personal accounts run a closed test with at least 12 testers opted in for 14 days in a row before an app can go public, so the Android release takes at least two weeks longer than the build itself.

## Order

1. Put the web app online (done)
2. Privacy policy page, which App Store and Play review both ask for (done)
3. JSON API and app sign-in on the server (done)
4. App shell, log-in, Today and the check-in (done), then Apple Health sync, trends and training
5. TestFlight build on the owner's iPhone, which is also how beta testers will get the app
6. Android

The invite beta waits for step 5.
