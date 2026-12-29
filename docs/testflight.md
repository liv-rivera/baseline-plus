# TestFlight

How the iPhone app gets to beta testers. Everything up to "When the membership starts" is free. The Apple Developer Program costs 99 USD a year and waits until 10 people with iPhones have asked for access.

## Who can test

| | Internal testers | External testers |
| --- | --- | --- |
| Who | People added to the App Store Connect account, up to 100 | Anyone with an email address or the public link, up to 10,000 |
| Apple's review | None | The first build of a version, before anyone gets it |
| Use it for | Your own iPhone, first | Beta testers |

A build stops working 90 days after it's uploaded, so send a new one before then. Apple asks for an internal group before it lets you make an external one. TestFlight access can't be sold ([guideline 2.2](https://developer.apple.com/app-store/review/guidelines/#beta-testing)).

People ask for access with the form on the homepage. **Settings > Beta invites** on the website counts the ones with iPhones toward the 10. **Approve** there emails them a link to create their Baseline+ account, which they can also make in the app with the same address. It doesn't add them to TestFlight, so add the same address there too.

## Already done

- The app has its own ID (`app.baselineplus.mobile`), icon, version, and the wording iOS shows before it reads Apple Health.
- It declares that it only uses standard encryption, so App Store Connect doesn't ask with every build.
- The [privacy policy](https://baselineplus.app/privacy) covers the iPhone app and Apple Health.
- A Release archive with Apple Health access builds (22 December 2026, Xcode 26.6, unsigned).

## Before outside testers get it

Beta builds have to follow the App Review Guidelines too, so these come before the external group, not before your own phone:

1. **Sign in with Apple, or no Google button.** [Guideline 4.8](https://developer.apple.com/app-store/review/guidelines/#login-services) wants a private log-in option beside Google. The steps are in [mobile-app.md](mobile-app.md#apple). Leaving the Google button out of the beta is the quick way.
2. **A sample account with recent days** for Apple's reviewer. The sample data is dated from the day it was loaded, so load it again on the live site just before you submit, or Today looks empty. To do that, paste all of `database/seed.sql` into Neon's SQL Editor with the production branch selected and run it. It only touches the sample account's records.
3. **A run on a real iPhone**, Apple Health included.
4. **A clinician's review of the workout swaps.** Someone qualified, such as a physiotherapist who works with chronic illness, needs to go through `mobile/src/features/swaps/swaps.ts`: which sessions are offered for what, the lengths, and when not to exercise. The same goes for `mobile/src/features/week/lighter.ts`, which says how much lighter the next two days get. Then take "no clinician has reviewed them yet" off the screen. Without a review, leave the link and the weekly plan off Today and More in the build testers get.

## When the membership starts

1. Enroll at [developer.apple.com/programs](https://developer.apple.com/programs/) with the Apple Account that's signed in to Xcode.
2. In [App Store Connect](https://appstoreconnect.apple.com), go to Apps, then **+**, then **New App**: iOS, name Baseline+, language English (U.S.), bundle ID `app.baselineplus.mobile`, SKU `baseline-plus`. If the ID isn't in the list yet, do step 3 up to choosing the team, then come back. App names are unique across the App Store, so have a second choice ready, such as "Baseline+ Check-in".
3. On the Mac, run `npm run ios:beta` in `mobile/`. It stops if `mobile/.env.local` exists, because that file can point the app at a local server. Otherwise it opens Xcode. Under **Signing & Capabilities**, choose the paid team.
4. In Xcode, pick **Any iOS Device** at the top, then **Product > Archive**. When it's done, choose **Distribute App > TestFlight & App Store**. Xcode numbers each upload by itself.
5. In App Store Connect, open **TestFlight**. The build shows up once Apple has processed it. Make an internal group with yourself in it, and install the app from the TestFlight app on your iPhone.
6. When that works, make an external group, add the build, fill in the text below and submit it. Once it's approved, add testers by email or turn on the public link.

## Text to paste

**Beta App Description**

> Baseline+ helps people with chronic conditions see how their symptoms, sleep and activity fit together. Answer a short daily check-in, connect Apple Health if you like, and look back at what your own records show. It describes what happened. It doesn't diagnose or predict, and it never tells you to do more.

**What to Test**

> Log in with your Baseline+ account, or create one with the address your invite went to. Then:
> - Fill in today's check-in.
> - Connect Apple Health on Today, and see whether the numbers match the Health app.
> - Look at Trends and Symptoms, and open Steps, Move, Rest and Breathwork from Today.
>
> Tell us what was confusing, slow or wrong. A screenshot helps: take one in the app, then choose Share Beta Feedback.

**Feedback email:** hello@baselineplus.app (make sure it reaches an inbox you read)

**Privacy policy:** https://baselineplus.app/privacy

**Review notes**

> Baseline+ is invite-only, and only invited addresses can create an account, so please use the sample account in the sign-in details. It has sample records in it. Accounts are deleted in the app under More > Account > Delete account.
>
> Apple Health is optional and read-only. Tap Connect Apple Health on Today to see the permission sheet. The app reads sleep, steps, active energy, heart rate variability, resting heart rate, high heart rate notifications, mindful minutes and workouts with their distance and heart rate, to show them beside the person's own check-ins. It works without them.
>
> Calendar access is optional and read-only. Open More > Your week > Bring in a calendar. The app reads the calendars the person ticks, to show their planned workouts in their week. It asks for full access because iOS has no read-only choice, and it never adds, changes or deletes an entry.
>
> The app is not a medical device and gives no medical advice.

**Sign-in details:** tick "Sign-in required" and enter the sample account's email and password. Never put the password in this repo.
