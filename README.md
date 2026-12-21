# Thanal (തണൽ)

A personal migraine tracker that stays usable during a migraine. Record an attack with one tap, add detail when you feel better, and keep a history you can understand and share.

> Tracking should never become another burden for someone experiencing a migraine.

**Status:** the foundation is in place, with no features yet. The next step is [milestone M1](docs/DEVELOPMENT_PLAN.md#m1-accounts-and-consent-f-01).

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
| [Data model](docs/DATA_MODEL.md) | Tables, validation, sync data, isolation |
| [Architecture](docs/TECHNICAL_ARCHITECTURE.md) | Portability contract, sync, code structure, testing, risks |
| [Privacy and security](docs/PRIVACY_AND_SECURITY.md) | Isolation, threats, user rights, safety language |
| [Development plan](docs/DEVELOPMENT_PLAN.md) | Milestones and definition of done |
| [Decisions](docs/DECISIONS.md) | Choices made, and questions still open |
| [Phase one prompt](docs/PHASE_ONE_PROMPT.md) | The instruction to give a coding agent to build and release v1.0 |

New to the project? Read the vision, then the user flows, then the development plan.

## Stack

Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui and PostgreSQL, shipped as one container image. It uses no cloud provider SDK, so it can run on Cloud Run, GKE, AWS or any container host.

## Getting started

Needs Node 22 with npm, and Docker with Compose.

```bash
npm ci
cp .env.example .env
docker compose up -d --wait   # PostgreSQL and a mail catcher
npm run db:migrate
npm run dev                   # http://localhost:3000
```

Mail sent by the app appears at http://localhost:58025. If port 3000 is taken, use `npm run dev -- -p 3001` and change `APP_URL` in `.env`. Use invented data only.

| Command | Purpose |
|---|---|
| `npm run typecheck`, `npm run lint` | Static checks, including the import boundaries |
| `npm run test:unit` | Tests that need nothing running |
| `npm run test:integration` | Tests on real PostgreSQL. Needs `docker compose up`; erases only the `thanal_test` database |
| `npm run test:e2e` | Builds the image and tests it in a separate, temporary Compose project. Run `npx playwright install chromium` once first |
| `npm run db:generate -- --name=<name>` | Writes a migration from schema changes. Add its policies and grants by hand |
| `npm run db:migrate` | Applies migrations |
| `docker compose --profile app up --build` | Runs the built image instead of `npm run dev` |
| `docker compose down -v` | Stops the services and erases the local databases |

## Rules that must not be broken

1. One tap starts and saves an episode. Nothing may be added before it.
2. Everything except the start of an episode is optional.
3. Blank means "not recorded", never zero or "no".
4. The interface never waits for the network to confirm a save.
5. Every table has row-level security and isolation tests before the interface uses it.
6. Possible triggers are associations, never causes.
7. No cloud provider SDK in the source.
