# Development Plan

Milestones to v1.0. Each ends in a working app, and only one is in progress at a time. To have a coding agent carry them out, use [PHASE_ONE_PROMPT.md](PHASE_ONE_PROMPT.md).

## Working agreement

For each milestone:

1. State the objective and the files affected.
2. Build the smallest useful scope.
3. Include validation, error handling, loading, empty and offline states.
4. Test it, including on a phone-sized screen.
5. Update the affected documents.
6. Report what is done and what remains.

**Done means:** acceptance criteria met; type check, lint and tests pass; new collections have rules, isolation tests and are covered by the deletion test; works at 320 px in both themes; no unexplained dependency; documents current; status below updated.

## Status

| Milestone | Status |
|---|---|
| M0 Foundation | Done. Open: CI has not run, because there is no remote; permanent location (Q-09) |
| M1 Accounts and consent | Done on the emulators. Open: Google sign-in on real iOS and Android; SEC-12 (D-40) |
| M2 Quick logging and sync | Done on the emulators. Open: the timing trial with 3 people |
| M3 Episode detail and symptoms | Done |
| M4 Medication | Done |
| M5 Calendar and history | Done. Open: screen reader check |
| M6 Statistics | Done. Open: comprehension check with 3 people |
| M7 Reports and export | Done. The PDF spike passed in Chromium; iOS Safari and Android are unverified |
| M8 Hardening | In progress. Security headers and install manifest built |
| v1.4 Head maps and calmer screens | Done on the emulators. Open: timing trial with the head map row; printing the report on iOS Safari and Android |
| M9 Release | Not started |
| v1.1 to v1.3 (F-11 to F-16) | Built ahead of the v1.0 release, on branch `v1.1-v1.3`, at the owner's request. Open: the quick-log timing trial again (F-11), cold offline start and an update between two deployed versions on real iOS and Android (F-13), the check-in's 20-second trial with people (F-14), wording review of triggers and medication answers (F-12, F-15), screen reader check of the head map (F-16). Pre-existing e2e failures, also on v1.0: "signing out with nothing unsent works offline" and "several doses in one episode" |

Until M9 there is no production environment, so use invented data only.

## M0 Foundation

> The database steps below were replaced by the Firebase emulators and Security Rules (D-33).

**Objective:** prove the whole toolchain, including the container, before any feature depends on it.

**Before starting:** decide the permanent location (Q-09), then run `git init`.

**Work**
1. Scaffold Next.js in a temporary folder and copy it in. The generator refuses folders with existing files such as `README.md`, and npm names must be lowercase, so use the name `thanal`.
2. Set up strict TypeScript, the import and provider-SDK lint rules, Tailwind tokens from the UI guidelines, and shadcn/ui with only the components in use.
3. Add `compose.yaml` with PostgreSQL and a mail catcher; validated environment variables; separate migration and app database roles.
4. Add the migration command and `withUser`, and prove row-level security with a test-only table.
5. Add the Dockerfile and health endpoints.
6. Set up Vitest, one Playwright smoke test against the built image, and CI with parallel jobs.

**Files:** `package.json` and tool configuration, `Dockerfile`, `compose.yaml`, `drizzle/`, `src/app/{layout,page}.tsx`, `src/app/globals.css`, `src/app/api/health/`, `src/server/{db,env}*`, `tests/`, `.env.example`, `.gitignore`, `.dockerignore`, CI workflow, `README.md`

**Done when**
- A fresh clone runs using only the README.
- The image runs as a non-root user, passes the smoke test and shuts down cleanly.
- The test proves that a query without a user context returns nothing.
- All checks pass with no cloud account.

**Not included:** sign-in, screens, real tables, deployment.

## M1 Accounts and consent (F-01)

**Objective:** a person can create a private space, and remove it.

**Needs:** Q-03 and Q-05, or their defaults.

**Work:** Google sign-in; email sign-up, login, reset and verification; consent on `/welcome`; app shell; account deletion with a test that covers every collection.

**Files:** `src/features/{auth,account}/`, `src/lib/firebase/`, `src/app/(auth)/`, `src/app/(app)/layout.tsx`, `firestore.rules`, tests

## M2 Quick logging and sync (F-02)

**Objective:** record an attack with one tap, online or not. This is the core of the product.

**Work, in order**
1. `lib/dates`, episode schema, rules and validation.
2. Firestore reads and writes that never wait for the network, tested offline and with two devices before any screen uses them.
3. Home, quick-log sheet, ongoing card, ending, saved and offline status. Built-in symptoms only.
4. Warn about unsynced changes at sign-out, and extend account deletion.
5. End-to-end test: log offline, reconnect, see it on a second device.

**Files:** `src/lib/dates/`, `src/features/episodes/`, `src/features/options/domain/`, `src/app/(app)/home/`, `firestore.rules`, tests

**Gate:** the owner runs the timing trial with at least 3 people. If they miss 15 seconds, fix it before M3.

## M3 Episode detail and symptoms (F-03, F-04)

**Objective:** complete, correct and back-fill records.

**Needs:** D-01 confirmed, or its default.

**Work:** detail page; time editor with precision; past entry; impact and notes; delete; "Add details" prompt; custom, archived and hidden symptoms.

**Files:** `src/app/(app)/episodes/`, `src/app/(app)/settings/`, `src/features/{episodes,options}/`, `firestore.rules`, tests

## M4 Medication (F-05)

**Objective:** log doses independently of episodes.

**Needs:** D-02 confirmed, or its default.

**Work:** medication list; dose sheet; editing and deleting doses; **Took medication** in the quick-log sheet; link to episodes; "Did it help?". Episode deletion unlinks doses.

**Files:** `src/features/medications/`, additions to Home, episode detail and settings, `firestore.rules`, tests

## M5 Calendar and history (F-06)

**Objective:** find and understand past records.

**Work:** shared day-counting function; calendar; day view; list; filters; search; medication history.

**Files:** `src/features/history/`, `src/app/(app)/history/`, `src/features/episodes/domain/`, tests

## M6 Statistics (F-07)

**Objective:** honest summaries.

**Work:** calculation functions and fixtures first, then cards, then charts with tables. Add the month overview to Home.

**Files:** `src/features/insights/`, `src/app/(app)/insights/`, Home, tests

## M7 Reports and export (F-08, and AUTH-8 from F-09)

**Objective:** take the records elsewhere.

**Work:** start with the PDF spike (D-17) and record the result. Then the report page, CSV and full JSON export.

**Files:** `src/features/{reports,account}/`, `src/app/(app)/reports/`, tests

## M8 Hardening (F-10, and the rest of F-09)

**Objective:** make the app fit to hold other people's health data.

**Work:** security headers; review against every SEC requirement; two-device deletion test; install manifest and icons; accessibility and performance passes; rules tested with the previous app version; draft privacy notice and terms for legal review.

**Files:** `next.config.ts`, `public/`, `src/features/account/`, tests, documents

## M9 Release

**Objective:** put v1.0 into the hands of a small private beta, with a way back.

**Needs from the owner:** Q-02, Q-06, Q-08 and Q-10 decided; the hosting account and domain; reviewed privacy notice; approval of the cost and of each production deployment.

**Work**
1. Write `docs/OPERATIONS.md`: deploy, roll back, back up, restore, rotate secrets, respond to an incident.
2. Set up staging, then deploy to Vercel from CI (D-28). Provider-specific steps stay in deployment files and that document.
3. On staging, rehearse a rules change, a rollback and a restore. Record the times.
4. Set up production: TLS, domain, a separate Firebase project, backups with point-in-time recovery, uptime check, error and budget alerts, two-factor authentication.
5. Complete the pre-release list in [PRIVACY_AND_SECURITY.md](PRIVACY_AND_SECURITY.md#before-public-release).
6. Deploy to production, run smoke tests with a test account and delete it. Tag `v1.0.0`.
7. Invite the beta group. Check errors, sync failures and email delivery daily for the first week.

**Files:** `docs/OPERATIONS.md`, deployment workflow and configuration, `README.md`

**Done when:** a beta user can sign up and log an attack on their own phone, NFR-8 to NFR-10 are proved, and no pre-release item is open for the chosen audience.

## Requirement coverage

| Milestone | Requirements |
|---|---|
| M1 | AUTH-1 to AUTH-7, AUTH-9 |
| M2 | QL-1 to QL-9, EP-10, SYM-1 |
| M3 | EP-1 to EP-9, SYM-2, SYM-3 |
| M4 | MED-1 to MED-6, MED-10, MED-11 |
| M5 | HIS-1 to HIS-6 |
| M6 | STA-1 to STA-8 |
| M7 | REP-1 to REP-5, AUTH-8 |
| M8 | NFR-1 to NFR-7 |
| M9 | NFR-8 to NFR-10 |
