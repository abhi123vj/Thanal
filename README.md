# Thanal (തണൽ)

A personal migraine tracker that stays usable during a migraine. Record an attack with one tap, add detail when you feel better, and keep a history you can understand and share.

> Tracking should never become another burden for someone experiencing a migraine.

**Status:** v1.0 features are built and pass every automated test on the emulators. Hardening (M8) is in progress; see the [development plan](docs/DEVELOPMENT_PLAN.md#status).

Thanal is a journal. It does not diagnose, predict attacks or recommend treatment.

## Documentation

These documents are the source of truth. Change the document before, or together with, the code.

| Document | Answers |
|---|---|
| [Product vision](docs/PRODUCT_VISION.md) | Why it exists, for whom, and what it will not do |
| [Requirements](docs/PRD.md) | What it must do, with IDs, and how numbers are calculated |
| [Roadmap](docs/FEATURE_ROADMAP.md) | Which features ship in which release, and acceptance criteria |
| [User flows](docs/USER_FLOWS.md) | Screens and step-by-step behaviour |
| [UI and UX](docs/UI_UX_GUIDELINES.md) | Colours, components, wording, accessibility |
| [Data model](docs/DATA_MODEL.md) | Collections, validation, isolation |
| [Architecture](docs/TECHNICAL_ARCHITECTURE.md) | Firebase, sync, code structure, testing, risks |
| [Privacy and security](docs/PRIVACY_AND_SECURITY.md) | Isolation, threats, user rights, safety language |
| [Development plan](docs/DEVELOPMENT_PLAN.md) | Milestones and definition of done |
| [Decisions](docs/DECISIONS.md) | Choices made, and questions still open |
| [Phase one prompt](docs/PHASE_ONE_PROMPT.md) | The instruction to give a coding agent to build and release v1.0 |

New to the project? Read the vision, then the user flows, then the development plan.

## Stack

Next.js (App Router), TypeScript, Tailwind CSS and shadcn/ui, shipped as one container image. Firebase provides accounts, storage and offline sync.

## Getting started

Needs Node 22 with npm, and Docker with Compose.

```bash
npm ci
cp .env.example .env
docker compose up -d --wait   # Firebase emulators; the first build takes a few minutes
npm run dev                   # http://localhost:3000
```

The emulators need no Firebase account and forget everything when they stop. If port 3000 is taken, use `npm run dev -- -p 3001`. Use invented data only.

**With a real Firebase project,** follow the note in `.env.example`; the emulators are then not needed. In the Firebase console, turn on Google under Authentication, and create the Firestore database in `asia-south1`, production mode. Then deploy the rules:

```bash
npx firebase-tools deploy --only firestore:rules --project <project-id>
```

| Command | Purpose |
|---|---|
| `npm run typecheck`, `npm run lint` | Static checks, including the import boundaries |
| `npm run test:unit` | Tests that need nothing running |
| `npm run test:integration` | Security Rules tests. Needs `docker compose up` |
| `npm run test:e2e` | Builds the image and tests it with its own emulators. Run `npx playwright install chromium` once first |
| `docker compose --profile app up --build` | Runs the built image instead of `npm run dev` |

`npm ci` also turns on a pre-commit hook (`.githooks/pre-commit`) that runs the type check, lint and unit tests, as CI does. The integration and end-to-end tests run on the pull request.

## Releasing

`main` is production. Merging into it deploys to https://thanal.4bh1.com.

The older addresses redirect there: `thanal-eight.vercel.app` through a domain setting in Vercel, and `thanal.web.app` through Firebase Hosting. The Hosting redirect is in `hosting/firebase.json` and needs deploying only when that file changes:

```bash
npx firebase-tools deploy --only hosting --config hosting/firebase.json --project thanal-f4336
```

1. Branch from an up-to-date `main`, commit, and push the branch.
2. Open a pull request. CI runs the type check, lint, unit, integration and end-to-end tests, and Vercel builds a preview.
3. Merge once every check passes. Vercel then builds `main` and puts it live.

`main` is protected, for administrators too: changes need a pull request, passing CI and a branch that is up to date with `main`. Force pushes are blocked. No review is required.

**Previews use the production Firebase project.** Anything saved in a preview goes into the real database. Use a test account and invented data.

**Security Rules are deployed by hand.** Vercel deploys only the app. When `firestore.rules` changes, make sure the new rules still accept the version of the app already in use, then deploy them before merging the app change that needs them:

```bash
npx firebase-tools deploy --only firestore:rules --project thanal-f4336
```

**To roll back,** find the last good production deployment and return to it:

```bash
vercel ls --environment production
vercel rollback <deployment-url>
```

Then revert the change on `main` through a pull request. After a rollback, Vercel stops putting new `main` builds live by itself; run `vercel promote <deployment-url>` on the fixed build to resume. A rollback does not change Security Rules or data.

## Rules that must not be broken

1. One tap starts and saves an episode. Nothing may be added before it.
2. Everything except the start of an episode is optional.
3. Blank means "not recorded", never zero or "no".
4. The interface never waits for the network to confirm a save.
5. Every collection has Security Rules and isolation tests before the interface uses it.
6. Possible triggers are associations, never causes.
7. Only `lib/firebase` and `features/*/data` use the Firebase SDK. No other provider SDK.
