# Mobile app plan

Baseline+ is getting a small companion app, iPhone first and Android after. It sits beside the web app rather than replacing it. The plan was agreed on 19 December 2026.

Where things stand: the site is live, the privacy policy is up, the JSON API and the server side of app sign-in are done, and the app shell is in `mobile/`. Next are the app's sign-in screen, the check-in, Apple Health sync and the today view.

## Why an app

The web app can only get Apple Health data from a full export: a zip you make on the phone, move to a computer and upload. A native app can read Apple Health directly through HealthKit, so HRV, resting heart rate, sleep, steps and workouts arrive on their own. That's the main reason for the app. Apple also turns down App Store apps that just wrap a website, so the app needs to do something the site can't.

## What's in it

- Sign in and stay signed in
- The daily check-in, with the same fields, presets and prompts as the web version
- Apple Health sync, into the same tables the file import uses (days already saved are skipped)
- A short "today" view, with a link to the full dashboard

Everything else, like comparisons, the weekly recap, import, export and settings, stays on the web.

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

`npm run test:app-sign-in` builds the site, signs in the way the app does and checks that the session holds, that other schemes are refused and that signing out works. It runs in CI. Sign-up and password reset stay on the website for now.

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

Expo's cloud builds aren't needed: building locally on the Mac covers it, and cloud builds for iPhone need the paid Apple account anyway. If HealthKit won't run on a real iPhone without the paid program, testing sync on the phone waits until TestFlight, and the Simulator covers it until then.

Google Play makes new personal accounts run a closed test with at least 12 testers opted in for 14 days in a row before an app can go public, so the Android release takes at least two weeks longer than the build itself.

## Order

1. Put the web app online (done)
2. Privacy policy page, which App Store and Play review both ask for (done)
3. JSON API and app sign-in on the server (done)
4. App shell (done), then sign-in, check-in, Apple Health sync and the today view
5. TestFlight build on the owner's iPhone, which is also how beta testers will get the app
6. Android

The invite beta waits for step 5.
