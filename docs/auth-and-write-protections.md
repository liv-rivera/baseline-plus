# Auth and write protections

Checked in December 2026 (T085) against the installed versions: Better Auth 1.7.6 and Next.js 16.3.3. `npm run test:local-release` checks everything marked **tested** against a production build, and CI runs it on every pull request.

## Sessions

- A sign-in lasts 7 days. While it's in use it rolls forward at most once a day. Both are set in `src/lib/auth.ts`. **Tested:** a new session expires 7 days out.
- There's no cookie cache, so every request checks the session in the database. Signing out, an expired session and a password reset (which revokes every session) take effect on the next request. **Tested:** after expiry or sign-out, `/home` redirects and `/api/metrics` returns 401.
- The session cookie is `HttpOnly` and `SameSite=Lax`. It's also `Secure` once `BETTER_AUTH_URL` starts with `https://`. **Tested:** HttpOnly and SameSite.
- Linking or unlinking Google needs a sign-in less than 5 minutes old. Deleting the account needs the current password.

## Trusted origins

- Better Auth trusts the origin of `BETTER_AUTH_URL`, the phone app's `baselineplus://` scheme, and on Vercel previews their own addresses (`src/lib/authOrigins.ts`, `src/lib/appUrl.ts`). Auth requests that carry cookies, such as sign-out, must come from that origin, and `callbackURL` values must point to it or be relative. **Tested:** a cross-site sign-out returns 403 and leaves the session alone, and a sign-in with an off-site `callbackURL` returns 403.
- Server actions (journal, check-ins, settings, invites) use Next.js's own check: the `Origin` must match the `Host`, or the action is refused.
- `POST /api/metrics`, `POST /api/vitals` and the phone app's check-in writes (`PUT`/`DELETE /api/check-ins/[date]`) refuse requests that the browser marks as cross-site, or whose `Origin` is none of those trusted origins and not the requested host. Requests from the phone app send no `Origin`, so they go straight to the sign-in check. That check runs before the session is read (`src/lib/sameOrigin.ts`). **Tested:** 403 with a valid session cookie.

## Throttles

- Sign-in, sign-up, change password and change email allow 3 requests per 10 seconds for each client address. Verification and reset emails allow 1 per minute. Everything else under `/api/auth` allows 100 per 10 seconds.
- Counts are kept in the `auth_rate_limits` table (migration 011), not in server memory. On Vercel each running copy of the app would otherwise keep its own count, and the limits would barely apply. **Tested:** the 4th sign-in from one address gets 429, another address still gets through, and the count is in the table.
- Better Auth reads the client address from `X-Forwarded-For`. Vercel replaces that header with the real address, so it can't be faked there ([Vercel request headers](https://vercel.com/docs/headers/request-headers)). If the app is ever run straight on the internet with `next start` and no proxy in front, the header can be faked and needs a proxy that sets it.
- Sign-up is invite-only, and a blocked address gets the same "check your email" answer as an invited one, so the response doesn't reveal who's on the list. **Tested:** no account is created.

## The public request form

`requestAccess` (the homepage's beta access form) is the only write anyone can make without signing in. It saves an email address, whether the person has an iPhone and an optional note to `beta_requests`, and nothing else.

- 3 tries a minute for each client address, counted in `auth_rate_limits`, and 30 new requests a day in total, because each one emails the owner.
- The answer is the same for a new address, a repeat, an invited address and an existing account, so the form doesn't reveal who has one.
- Once the beta is full the form says so and calls itself a waitlist. That tells visitors at least 20 people have signed up, and nothing about who.
- A request never lets anyone sign up. Only the owner approving it adds the invite.
- The email to the owner leaves out the address and note, since a stranger typed them.

## Account-scoped writes

Every other write takes the account from the session, never from the request:

| Write | Where | How it's scoped |
| --- | --- | --- |
| CSV and Apple Health import | `POST /api/metrics` | session user; a mismatched `X-Baseline-Preview-Owner` returns 409 |
| HRV and resting heart rate | `POST /api/vitals` | session user; same preview check |
| Imported symptoms and workouts | `POST /api/imported-details` | session user; same preview check; JSON only; cross-site requests refused |
| Journal day | `saveDay` action | session user must equal the form's `owner` |
| Check-in | `submitCheckIn` action | same; fields are loaded for that user only |
| Daily reminder | `turnOnReminder`, `turnOffReminder` actions | same; only known push services are accepted as addresses |
| Check-in settings | `manageCheckIn` action | same; every query filters on `user_id` |
| Delete all data | `deleteAllData` action | same; also needs "DELETE" typed |
| Beta invites and answering access requests | `manageInvite` action | verified owner email only |
| Check-in from the phone app | `PUT`/`DELETE /api/check-ins/[date]` | session user; JSON only; cross-site requests refused |
| Settings from the phone app | `PUT /api/check-ins/settings`, `PUT`/`DELETE /api/check-ins/fields/[id]`, `PUT /api/about-you`, `PUT /api/usage/choice`, `POST`/`DELETE /api/connections/[provider]`, `POST`/`PUT /api/connections/oura/app` | session user; cross-site requests refused |
| Delete all data from the phone app | `DELETE /api/records` | same; also needs "DELETE" in the body |
| Export | `GET /api/export` | session user, `Cache-Control: private, no-store` |

The database backs this up: check-in answers have a foreign key on `(field_id, user_id)`, so an answer can't point at another account's field.

**Tested:** each of two accounts imports a day while naming the other account in the body. The day lands only in the signer's account, and a preview owner set to the other account returns 409. Heart readings are saved under the signer only.
