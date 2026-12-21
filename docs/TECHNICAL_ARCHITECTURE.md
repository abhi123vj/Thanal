# Technical Architecture

## Overview

```text
Browser
  ├── UI  ⇄  IndexedDB (records + outbox)
  └── sync over HTTPS
        │
One container image: Next.js server
  ├── pages and static files
  ├── /api/auth/*      accounts and sessions
  ├── /api/sync        push and pull changes
  └── /api/health/*    liveness and readiness
        │
PostgreSQL            SMTP server
```

One application, one image, one database. The API is part of the Next.js app: a solo developer gains nothing from a second service, and one origin means no cross-origin setup.

## Portability contract

The backend may depend on these and nothing else (D-22):

| Need | Interface | Today, locally | GCP / GKE | AWS |
|---|---|---|---|---|
| Run the app | OCI container, HTTP on `PORT` | Docker | Cloud Run or GKE | ECS or EKS |
| Data | PostgreSQL 17+, connection string | Postgres container | Cloud SQL | RDS |
| Email | SMTP | Local mail catcher | Any provider | SES or any provider |
| Secrets, configuration | Environment variables | `.env` | Secret Manager | Secrets Manager |
| Logs | JSON lines on stdout | Terminal | Cloud Logging | CloudWatch |
| TLS, domain | Terminated in front of the container | None | Load balancer | Load balancer |

**Rules**
- No cloud provider SDK in `src/`. A lint rule blocks `firebase*`, `@google-cloud/*`, `@aws-sdk/*` and `@vercel/*`.
- No local disk, in-memory session or in-process job is relied on. Any instance can serve any request.
- One image runs in every environment. `NEXT_PUBLIC_*` variables are banned because Next.js fixes them into the image at build time.
- Do not use Next.js features that need shared state between instances: Server Actions, incremental regeneration, image optimization.
- CI proves the contract by running the end-to-end tests against the built image and a plain PostgreSQL container.

Kubernetes manifests and Terraform are not written until a move is planned. Unused ones go stale.

## Stack

Versions are the npm releases current on 21 December 2026. The lockfile pins exact versions.

| Area | Choice | Version |
|---|---|---|
| Framework | Next.js App Router (`output: "standalone"`), React | 16.5, 19.3 |
| Language | TypeScript, `strict` and `noUncheckedIndexedAccess` | 7.1 |
| Styling | Tailwind CSS, shadcn/ui, Lucide | 4.3 (Tailwind) |
| Database | PostgreSQL through `pg` and Drizzle | 8.23, 0.45 |
| Auth | Better Auth, storing in our PostgreSQL | 1.7 |
| Email | Nodemailer over SMTP | 10.6 |
| Browser store | Dexie | 4.4 |
| Validation | Zod, shared by browser and server | 4.6 |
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
├── compose.yaml                app, PostgreSQL, mail catcher
├── public/
├── docker/                     database roles for local and CI use
├── drizzle/                    SQL migrations, including policies
├── scripts/                    e2e.sh: build, run and test the image
├── src/
│   ├── app/
│   │   ├── (auth)/             login, signup, reset-password, welcome
│   │   ├── (app)/              home, history, episodes, insights, reports, settings
│   │   └── api/                auth, sync, account, health; thin handlers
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
│   │   └── local/              IndexedDB, outbox, sync client
│   └── server/                 server-only code
│       ├── db/                 schema, connection, withUser()
│       ├── auth/
│       ├── sync/
│       ├── email/
│       └── env.ts
└── tests/
    ├── integration/            API and database, on real PostgreSQL
    └── e2e/
```

| Code | May import |
|---|---|
| `features/*/domain` (types, Zod schemas, calculations) | `lib/dates` only |
| `features/*/data` (local reads and writes) | domain, `lib/local` |
| `features/*/components`, `hooks` | data, domain |
| `server/*` | domain, never components or `lib/local` |

ESLint enforces the boundaries, and files in `server/` import `server-only`. There are no repository interfaces or dependency injection: PostgreSQL is the portable layer, so a second abstraction over it would add work without adding portability.

## Rendering

Pages behind sign-in are server components that render a client feature component. Records come from the browser store, never from server rendering. An auth gate in the `(app)` layout redirects signed-out visitors for convenience; the API enforces access. Charts load only on `/insights`.

## Sync

**The interface reads and writes only the browser store.** It never waits for the network.

**Saving a change**
1. Validate with Zod.
2. In one IndexedDB transaction, update the record and append a change to the outbox.
3. The UI updates from the store and shows "Saved on this device", then "Saved" once the server accepts it.

**A change** is `{ mutationId, entity, op: create | update | delete, recordId, fields }`. An update carries only changed fields. Fields that must agree, such as all start and end fields, are always sent together.

**`POST /api/sync`** takes `{ since, changes }`, with at most 100 changes. Each change runs in its own transaction, in order:
1. If the mutation ID was already applied, report success. A create whose record ID already exists also succeeds without changing it; any change to a deleted record returns `gone`.
2. Validate the change, and the full record that results from it.
3. Increment the user's revision, write, and record the mutation ID.

The response has a result per change, plus every record and deletion with a revision above `since`, in pages. A page never splits a revision, and all tables are read in one database snapshot. One endpoint covers push and pull. Preferences are the entity `profile`, which allows only `update`.

**Applying the response** happens in one IndexedDB transaction. Accepted changes leave the outbox. Incoming records replace local ones, and then any changes still in the outbox are reapplied on top, so an unsent edit is never visibly undone.

**When it runs:** after a change, when the app opens, on focus and on reconnection, with increasing delays after failures. Only one tab syncs at a time, using the Web Locks API.

| Situation | Result |
|---|---|
| Two devices edit different fields | Both kept |
| Two devices edit the same field | The one that reaches the server last wins |
| One edits, one deletes | The deletion wins; the server answers `gone` and the edit is dropped with a notice |
| Response lost, request repeated | Recognized by mutation ID |
| Change rejected as invalid | Set aside with later changes to the same record, shown to the user, never silently dropped. Others continue |
| Session expired | Outbox kept until the same user signs in again |
| Account deleted elsewhere | The request names the store's user ID. If it is in `deleted_accounts`, the server answers `account_deleted` and the browser clears that store |
| App too old for the API | Outbox kept; the user is asked to reload |

**Limits.** Opening the app with no connection needs a service worker, planned for v1.1. Browsers may clear site data, so the app requests persistent storage and always shows unsynced state.

## Authentication

- Database sessions in `HttpOnly`, `Secure`, `SameSite=Lax` cookies. No tokens in browser storage.
- Email and password first, then Google as a standard OAuth provider. Neither depends on where the app is hosted.
- Signing out clears the browser store. The session cookie cannot be removed offline, so in that case the app records the intent and ends the session first thing on the next connection, before loading any data.
- State-changing requests require a matching `Origin` and a JSON content type.
- Rate limits are stored in PostgreSQL, since instances share no memory.
- `withUser(userId, fn)` opens a transaction, sets `app.user_id` and passes the transaction on. It is the only way to reach record tables.

## Dates

`lib/dates` is the only code that converts between instants and local dates. It takes the time zone as an argument and never reads the device zone implicitly. Tests cover midnight crossings, daylight-saving changes, travel and leap days.

## Statistics and exports

- Statistics are pure functions in `features/insights/domain`, run in the browser. Screens and reports share them.
- CSV is UTF-8 with a byte-order mark and quoted fields. Cells starting with `=`, `+`, `-` or `@` are prefixed with an apostrophe to stop formula execution in spreadsheets.
- PDF uses a print stylesheet (D-17).
- Reports and exports are generated in the browser after a sync. If changes are unsynced or the device is offline, the page says the export may be incomplete.

## Configuration

Validated at server start; the app refuses to start if one is missing or malformed.

| Variable | Secret | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | App role |
| `MIGRATION_DATABASE_URL` | Yes | Migration role; not given to the running app |
| `APP_URL` | No | Public address, used for links and origin checks |
| `AUTH_SECRET` | Yes | Signs session cookies |
| `SMTP_URL`, `EMAIL_FROM` | URL only | Outgoing email |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Second only | Optional. Without them, the Google button is hidden |
| `PORT`, `LOG_LEVEL`, `DATABASE_POOL_SIZE` | No | Optional runtime settings |

## Container

- Multi-stage build, minimal runtime image, non-root user, no secrets in any layer.
- The same image runs migrations through a different command, as a one-off job before the new version starts.
- `/api/health/live` checks only the process. `/api/health/ready` also checks the database.
- On `SIGTERM`, Next.js stops accepting requests, finishes those in progress and exits with code 143, which closes the database connections. A platform should allow 10 to 30 seconds.
- Pool size is configurable, because instances multiplied by pool size must stay under the database's limit.

## Environments

| Environment | App | Data |
|---|---|---|
| Local | `next dev` | Compose |
| CI | Built image | Fresh containers |
| Staging | Same image as production | Own database, invented data only |
| Production | Image promoted from staging | Managed PostgreSQL with point-in-time recovery |

**Release:** build the image once, tag it with the commit, deploy to staging, run smoke tests, back up, migrate, deploy to production, run smoke tests. **Rollback:** redeploy the previous image; the database stays, because migrations are backward compatible.

The first host is Cloud Run with Cloud SQL in Mumbai, `asia-south1` (D-28).

## Moving to another platform

1. Create PostgreSQL, a container service, secrets and SMTP access on the target.
2. Deploy the same image and rehearse with a restored backup.
3. Lower the DNS lifetime a day ahead.
4. Stop writes on the old host. Browsers keep logging into their outboxes, so users can still record attacks.
5. Copy the database with `pg_dump` and `pg_restore`, then compare row counts.
6. Start the new host with the same `AUTH_SECRET` and domain, so sessions stay valid and outboxes find the new server.
7. Switch DNS and run smoke tests. Keep the old database read-only until the new one is trusted.

Keep the domain under your control and unchanged: browser data belongs to the domain, so a new one would strand unsynced entries.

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
| Sync | Every row of the sync table above, including lost responses and two devices |
| Integration | Real PostgreSQL: isolation, policies with the app filter removed, constraints, migrations from empty and from the previous release |
| End to end | Against the built image: sign up, quick log, offline log and sync, edit, export, delete account |
| Manual | iOS Safari and Android Chrome, screen reader, 200% zoom, dim light |

CI runs type check, lint, unit, integration and end-to-end tests as separate parallel jobs.

## Technical risks

| Risk | Effect | Response |
|---|---|---|
| Sync is our own code | Lost or duplicated entries | Small protocol, one endpoint, thorough sync tests before M3 |
| A missing user filter | Exposed health data | `withUser`, row-level security, cross-user tests on every table |
| Browser clears data before sync | Lost entries | Sync at once, show pending state, request persistent storage |
| Running our own auth | Account takeover | A maintained library with its defaults, rate limits, prompt updates |
| Email is not delivered | Users locked out | Authenticate the sending domain; test with major mail providers |
| Fixed monthly database cost | Ongoing spend from day one | Confirm current prices before M9 |
| Cold starts on a scaled-to-zero host | Slow first load | Measure; logging in an open app is unaffected |
| Print-to-PDF differs by device | Unreliable reports | Spike at the start of M7, with a fallback library |
| Very recent major versions in the stack | Incompatible tooling | Prove the full toolchain in M0; pin versions |
