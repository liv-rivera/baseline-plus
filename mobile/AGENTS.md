This is the Baseline+ phone app: the main Baseline+ product, built with Expo and React Native. The Next.js web app at the repo root is its server. Its own package.json, lockfile, lint and type check live in this folder. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building (no EAS for now)

Baseline+ pays for nothing it doesn't have to yet, so the app is built locally on a Mac with Xcode, not with EAS cloud builds:

- `npm run ios` builds a development build and opens it in the iOS Simulator (`expo prebuild`, then `expo run:ios`). `npm run ios:health` does the same with Apple Health access.
- `npm run ios:device` installs it on a plugged-in iPhone signed with a free Apple account (installs expire after 7 days).
- EAS Build and TestFlight wait for the paid Apple Developer Program (task X14 / T282). Don't add `eas.json` or EAS commands before then.

The app talks to the web app at `EXPO_PUBLIC_API_URL` (default https://baselineplus.app, see `src/lib/config.ts`). Signed-in API routes live in the web app under `src/app/api/` at the repo root.

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
