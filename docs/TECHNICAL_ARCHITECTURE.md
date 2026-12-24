# Technical Architecture

## Overview

```text
Browser
  ├── UI  ⇄  Firestore SDK (records, offline cache, pending writes)
  │             └── HTTPS ──> Cloud Firestore, guarded by Security Rules
  ├── Firebase Authentication (Google, email)
  └── pages, settings and static files
        │
One container image: Next.js server
```

The server only delivers the app. Records never pass through it, and it holds no secrets.

## Dependence on Firebase

Accounts, storage and sync depend on Firebase (D-33). The rest stays portable:

- The Firebase web SDK is the only provider SDK, and only `lib/firebase` and `features/*/data` may import it. Lint enforces this.
- One image runs in every environment. `NEXT_PUBLIC_*` variables are banned because Next.js fixes them into the image at build time; the server passes the Firebase settings to the page instead.
- No local disk, in-memory session or in-process job is relied on.
- Do not use Next.js features that need shared state between instances: Server Actions, incremental regeneration, image optimization.
- CI runs the end-to-end tests against the built image and the Firebase emulators, with no cloud account.

## Stack

Versions are the npm releases current on 21 December 2026. The lockfile pins exact versions.

| Area | Choice | Version |
|---|---|---|
| Framework | Next.js App Router (`output: "standalone"`), React | 16.5, 19.3 |
| Language | TypeScript, `strict` and `noUncheckedIndexedAccess` | 7.1 |
| Styling | Tailwind CSS, shadcn/ui, Lucide | 4.3 (Tailwind) |
| Accounts, records, offline sync | Firebase web SDK | 13.5 |
| Validation | Zod | 4.6 |
| Dates | date-fns for calendar arithmetic, `Intl` for time zones | 4.4 |
| Charts | Recharts through shadcn charts | 3.11 |
| Tests | Vitest, Testing Library, Playwright | 5.1, –, 1.66 |

**Tooling:** Node 22, npm, Docker with Compose. All are installed on the current machine. TypeScript 7 does the type checking; TypeScript 6 is installed beside it only for the lint tooling (D-31).

## Directory structure

The target structure. Folders appear with the milestone that needs them.

```text
thanal/
├── README.md
├── docs/
├── Dockerfile
├── compose.yaml                app and Firebase emulators
├── firebase.json, firestore.rules
├── public/
├── docker/                     image for the Firebase emulators
├── scripts/                    e2e.sh: build, run and test the image
├── src/
│   ├── app/
│   │   ├── (auth)/             login, signup, reset-password, welcome
│   │   ├── (app)/              home, history, episodes, insights, reports, settings
│   │   └── api/                health
│   ├── features/
│   │   ├── auth/
│   │   ├── episodes/
│   │   ├── medications/
│   │   ├── options/
│   │   ├── history/
│   │   ├── insights/
│   │   ├── reports/
│   │   └── account/
│   ├── components/             ui/ from shadcn, shared app components
│   ├── lib/
│   │   ├── dates/
│   │   └── firebase/           connection, offline cache
│   └── server/                 server-only code: env.ts, log.ts
└── tests/
    ├── integration/            Security Rules, on the Firestore emulator
    └── e2e/
```

| Code | May import |
|---|---|
| `features/*/domain` (types, Zod schemas, calculations) | `lib/dates` only |
| `features/*/data` (Firestore reads and writes) | domain, `lib/firebase`, the Firebase SDK |
| `features/*/components`, `hooks` | data, domain |
| `server/*` | domain, never components or `lib/firebase` |

ESLint enforces the boundaries, and files in `server/` import `server-only`. There are no repository interfaces or dependency injection; `features/*/data` is the boundary.

## Rendering

Pages behind sign-in are server components that render a client feature component. Records come from Firestore's local cache, never from server rendering. An auth gate in the `(app)` layout redirects signed-out visitors for convenience; Security Rules enforce access. Charts load only on `/insights`.

## Sync

Firestore keeps a local copy of the records and a queue of pending writes, and sends them when there is a connection.

- **The interface never waits for the network.** A Firestore write settles only once the server confirms it, so awaiting one would freeze the UI offline. The UI follows the local snapshot instead (D-13).
- IDs are generated in the browser, so records can be created offline.
- The sync indicator counts each change until the server answers it, as well as reading snapshot metadata, which misses deletions (D-64).
- Edits send only the changed fields. When two devices edit the same field, the last write to reach the server wins.
- A write refused by the rules is undone locally, so validate with Zod first and show any refusal. Never drop one silently. Refusals are kept on the device until retried or discarded.
- Several tabs share one local copy.

**Limits.** Opening the app with no connection needs a service worker, planned for v1.1. Browsers may clear site data, so the app requests persistent storage and always shows unsynced state.

## Authentication

- Firebase Authentication, with Google and email. The SDK keeps the session in IndexedDB, not in a cookie.
- Google opens in a pop-up (D-34). Each address the app runs on must be listed under Authorized domains in Firebase.
- Signing out ends the session, clears this device's copy and reloads the page. Unsynced changes would be lost, so warn first once records exist (M2).

## Dates

`lib/dates` is the only code that converts between instants and local dates. It takes the time zone as an argument and never reads the device zone implicitly. Tests cover midnight crossings, daylight-saving changes, travel and leap days.

## Statistics and exports

- Statistics are pure functions in `features/insights/domain`, run in the browser. Screens and reports share them.
- CSV is UTF-8 with a byte-order mark and quoted fields. Cells starting with `=`, `+`, `-` or `@` are prefixed with an apostrophe to stop formula execution in spreadsheets.
- PDF uses a print stylesheet (D-17).
- Reports and exports are generated in the browser after a sync. If changes are unsynced or the device is offline, the page says the export may be incomplete.

## Configuration

Validated at server start; the app refuses to start if one is missing or malformed. None is secret: the Firebase values identify the project and are sent to every browser. Security Rules protect the data.

| Variable | Purpose |
|---|---|
| `FIREBASE_PROJECT_ID`, `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_APP_ID` | The Firebase web app |
| `FIREBASE_AUTH_EMULATOR_URL`, `FIRESTORE_EMULATOR_HOST` | Local and CI only. Accepted only with a `demo-` project, which cannot be real |
| `PORT`, `LOG_LEVEL` | Optional runtime settings |

## Container

- Multi-stage build, minimal runtime image, non-root user, no secrets in any layer.
- `/api/health/live` checks the process. There is no readiness check, because the server depends on nothing.
- On `SIGTERM`, Next.js stops accepting requests, finishes those in progress and exits with code 143. A platform should allow 10 to 30 seconds.

## Environments

| Environment | App | Data |
|---|---|---|
| Local | `next dev` | Emulators, or the development project |
| CI | Built image | Emulators |
| Staging | Vercel preview deployment | Its own Firebase project, invented data only |
| Production | Vercel production deployment of the tested commit | Its own Firebase project |

**Release:** deploy the rules and a Vercel preview of the commit to staging, run smoke tests, then deploy the rules and the same commit to production. Vercel builds each from source. **Rollback:** return production to the previous Vercel deployment. Rules must accept the previous app version, because browsers may run it for days.

**Today:** there is no separate staging project yet. Previews share the production Firebase project, and merging into `main` deploys the app to production. See [Releasing](../README.md#releasing).

The first host is Vercel, with functions in Mumbai, `bom1` (D-28).

## Errors

| Case | Behaviour |
|---|---|
| Invalid input | Message beside the field; input is kept |
| Offline or server unavailable | Quiet status text; logging continues |
| Change rejected | Keep the entry, explain, offer retry |
| Local store fails (full or blocked) | Say clearly that the entry was not saved |
| Unexpected error | Error boundary with a way back to Home. Logs contain codes and request IDs, never record content |

## Testing

| Layer | Focus |
|---|---|
| Unit | Dates, day counting, statistics, validation, CSV |
| Component | Quick log, time editing, form errors |
| Integration | Security Rules on the emulator: isolation, validation, unknown paths; offline writes and two devices from M2 |
| End to end | Against the built image: sign up, quick log, offline log and sync, edit, export, delete account |
| Manual | iOS Safari and Android Chrome, screen reader, 200% zoom, dim light |

CI runs type check, lint, unit, integration and end-to-end tests as separate parallel jobs.

## Technical risks

| Risk | Effect | Response |
|---|---|---|
| A mistake in the Security Rules | Exposed health data | Refuse by default, isolation tests for every collection, rules deployed only from the repository |
| Records tied to Firebase | Costly to move | SDK confined to two places; full JSON export (AUTH-8) |
| Browser clears data before sync | Lost entries | Sync at once, show pending state, request persistent storage |
| Email is not delivered | Users locked out | Test Firebase's account emails with major providers |
| Usage-based Firestore cost | Unexpected bills | Budget alerts; confirm current prices before M9 |
| Cold starts on a scaled-to-zero host | Slow first load | Measure; logging in an open app is unaffected |
| Print-to-PDF differs by device | Unreliable reports | Spike at the start of M7, with a fallback library |
| Very recent major versions in the stack | Incompatible tooling | Prove the full toolchain in M0; pin versions |
