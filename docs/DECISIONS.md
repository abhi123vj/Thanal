# Decisions

Log of product and technical decisions, plus the questions still open. When a decision changes, add a new entry and mark the old one superseded; do not rewrite history.

Status values: **Accepted** (build on it), **Proposed** (the working default, needs the owner's confirmation or a spike before the milestone named).

## Resolving tensions in the project brief

The brief describes some capabilities both as core requirements (§4) and as later-stage work (§3). These entries settle which release owns them.

### D-01 Detailed fields are split between v1.0 and v1.1 (Proposed, confirm before M3)
- **Tension:** §4.3 and §4.7 list pain location, pain characteristics, aura, triggers, relief methods and side effects as core. §3 puts detailed symptoms, triggers and pain location in Stage 2.
- **Decision:** v1.0 has times, type, severity, symptoms, medication, daily activity impact and notes. The rest ships in v1.1.
- **Why:** v1.0 then covers every item §4.11 requires in a report, with the smallest possible form.

### D-02 v1.0 records medication effectiveness; v1.3 analyses it (Proposed, confirm before M4)
- **Tension:** §3 puts "medication effectiveness" in Stage 2, but §4.11 requires it in the first reports.
- **Decision:** v1.0 has one optional "Did it help?" answer per dose. Summaries per medication come in v1.3.

### D-03 Daily check-in is v1.2 (Accepted)
- **Consequence:** In v1.0, headache days come only from logged episodes. A day without an entry is "nothing recorded", never "headache-free".

## Product decisions

### D-04 Starting an episode is one tap, and that tap saves (Accepted)
Tapping **Start migraine** writes the episode immediately. Severity and symptoms are optional follow-ups that save as they are tapped. There is no save button to forget. An **Undo** action covers accidental taps.

### D-05 Three episode types (Accepted)
`migraine`, `headache`, `unsure`. The start button creates `migraine`; one tap changes it. `unsure` exists so people do not have to diagnose themselves.

### D-06 How days are counted (Accepted)
- A **migraine day** is a local calendar day touched by at least one `migraine` episode.
- A **headache day** is a local calendar day touched by an episode of any type, so migraine days are a subset. The UI always says "Headache days (including migraine)".
- An episode crossing midnight counts for each day it touches.
- An episode that is ongoing, or whose end date is unknown, counts for its start day only. The UI says so. This may undercount, but a forgotten open episode can never inflate the totals.

### D-07 Severity is one optional 0–10 number, the worst pain so far (Accepted; "not a slider" is superseded by D-50)
Eleven tap targets, not a slider: sliders need fine motor control. 0 is valid, because migraine can occur without head pain. "Not recorded" is stored as `null`, never 0. Pain readings over time are out of scope until there is evidence people want them.

### D-08 Multiple ongoing episodes are allowed (Accepted)
If one is ongoing, the home screen leads with updating it, and "Start another" stays available. Nothing is closed or overwritten automatically.

### D-09 "Remember frequent options" is derived, not stored (Accepted)
Options are ordered by use in the 20 most recent episodes, which are already loaded. This needs no counters to keep in sync.

### D-10 No analytics or crash-reporting service in v1.0 (Accepted)
Speed and usability are measured in hands-on tests. Any later telemetry must exclude health content and be opt-in.

## Technical decisions

### D-11 The browser talks directly to Firestore (Superseded by D-22, D-24)
No Next.js API layer in v1.0. Security Rules are the authorization boundary, and health records never pass through Vercel.
- **Trade-off:** rules carry the validation burden and need thorough tests.

### D-12 Records live in subcollections under `users/{uid}` (Superseded by D-23)
Isolation is one path match, and no query can cross users.

### D-13 Offline persistence is on, and writes are not awaited by the UI (Superseded by D-24)
Firestore write promises do not resolve until the server confirms, so awaiting one would freeze the UI offline. IDs are generated on the client and the UI follows the local snapshot. Sign-out clears the local cache.
- **Trade-off:** records sit unencrypted in the browser profile while signed in. This is disclosed to users.

### D-14 Quick logging is a sheet on the home screen, not a route (Accepted)
Navigating to a dynamic route needs the network. A sheet that is already loaded does not.

### D-15 Local dates are stored beside timestamps (Accepted)
Each record has an instant, an IANA time zone and a `YYYY-MM-DD` local date. History therefore does not shift when a user travels.

### D-16 Statistics are computed on the client from loaded records (Accepted)
A heavy user has a few hundred episodes a year, so stored aggregates would add drift for no benefit. Revisit if a one-year view takes over 1 second on a mid-range phone.

### D-17 PDF export uses a print-optimized page and the browser's "Save as PDF" (Proposed, spike in M7)
- **Why:** it renders notes in any script, including Malayalam, without shipping fonts or a PDF library, and data stays on the device.
- **Risk:** more steps on mobile, and behaviour in an installed iOS app is unverified. If the spike fails, evaluate a client-side PDF library, testing Malayalam shaping specifically.

### D-18 Account deletion runs on the client (Superseded by D-26)
Flag the account, delete subcollections, delete the user document, then delete the Auth user. It is resumable if interrupted, and avoids Cloud Functions and an Admin SDK secret.
- **Trade-off:** the user must keep the app open until it completes.

### D-19 Minimal dependencies (Superseded by D-27)
Next.js, React, Tailwind, shadcn/ui, Lucide, Firebase, Zod, date-fns, and Recharts through shadcn charts. No global state library, data-fetching library or form library until a concrete need appears. npm is the package manager.

### D-20 Firebase Storage is not enabled (Superseded by D-22)
No v1.x feature uploads files.

### D-21 Separate Firebase projects for development and production (Superseded by D-29)
Preview deployments use development. Automated tests use emulators only.

## Decisions from the portability review, 21 December 2026

The owner requires a backend that can later move to AWS or GKE. Firestore cannot meet that: its Security Rules held the authorization and its SDK provided offline storage, so leaving would have meant rewriting both. These entries replace the Firebase and Vercel choices in the original brief, as the owner confirmed on 21 December 2026.

### D-22 The backend depends only on open interfaces (Superseded by D-33)
An OCI container, PostgreSQL, SMTP, environment variables and HTTPS. No provider SDK in the source. The contract, and how CI checks it, is in [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md#portability-contract).
- **Rejected:** hiding Firestore behind an interface. The interface would port, but the data, authorization and offline behaviour would not.

### D-23 PostgreSQL with row-level security (Superseded by D-33)
Available from every major cloud and on Kubernetes. Row-level security repeats the user filter inside the database.
- **Trade-off:** a managed database usually has a fixed monthly cost, unlike Firestore's free tier.

### D-24 A browser store with an outbox, synced through our API (Superseded by D-33)
Replaces Firestore's offline support. The UI reads and writes IndexedDB only, and a background sync exchanges changes. Records sit unencrypted in the browser profile while signed in, which is disclosed; sign-out clears them.
- **Trade-off:** we own the sync code. This is the largest cost of portability, so M2 has its own sync tests.

### D-25 Accounts are kept in our own database, through Better Auth (Superseded by D-33)
Users, password hashes and sessions move with the database, so changing cloud does not force password resets.
- **Trade-off:** we are responsible for updates and email delivery.

### D-26 Account deletion is one server transaction, built in M1 (Superseded by D-33)
Deleting the auth user cascades to every table. Each later migration extends the deletion test.

### D-27 Dependencies (Superseded by D-33)
Next.js, React, Tailwind, shadcn/ui, Lucide, `pg`, Drizzle, Better Auth, Nodemailer, Dexie, Zod, date-fns, and Recharts through shadcn charts. No global state, data-fetching or form library until a concrete need appears. npm is the package manager.

### D-28 First host is Vercel, with functions in Mumbai, `bom1` (Accepted; revised 21 December 2026)
The owner first chose Cloud Run with Cloud SQL in `asia-south1`, then changed the host to Vercel the same day. Mumbai stays the region (Q-01), set in `vercel.json`. The monthly cost still needs approval (Q-06).
- **Trade-off:** Vercel builds from source and does not run our image. The `Dockerfile` stays so the app can move to another host, but the image is not what we deploy.
- **Unchanged:** the browser talks directly to Firestore (D-11), so health records do not pass through Vercel.

### D-29 One image, separate databases for staging and production (Superseded by D-33)
Staging and local environments contain invented data only.

### D-30 No maximum episode length (Accepted)
The earlier 90-day limit existed only for Firestore queries. It would have forced people with continuous headache to record something untrue.

## Decisions from M0, 21 December 2026

### D-31 TypeScript 7 checks types; TypeScript 6 serves the lint tooling (Accepted)
`typescript-eslint` needs the compiler API, which TypeScript 7 does not offer yet. This is the setup Next.js documents. Remove the alias when `typescript-eslint` supports version 7.

### D-32 Supporting packages beyond D-27 (Accepted)
Packages for PostgreSQL and its migrations were removed by D-33.
- `server-only`: makes importing server code into the browser a build error.
- `cn`, `class-variance-authority`: imported by the components shadcn/ui generates.
- `radix-ui`: imported by the shadcn/ui button.
- Development only: Vitest and Playwright run the tests, and `@firebase/rules-unit-testing` tests the Firestore rules.

## Return to Firebase, 21 December 2026

### D-33 Firebase provides accounts, storage and offline sync (Accepted)
The owner chose Firebase after M0, knowing the trade-offs below. Firebase Authentication replaces Better Auth, and Firestore replaces PostgreSQL, the browser outbox and `/api/sync`.
- **Restored:** D-11 (the browser talks directly to Firestore; Security Rules are the authorization boundary), D-12 (records under `users/{uid}`), D-13 (offline persistence, writes not awaited) and D-18 (account deletion from the client).
- **Kept:** one container image that runs anywhere, with settings read at run time. The first host is set by D-28.
- **Gain:** offline sync is no longer our own code, which was the largest risk in the plan.
- **Trade-off:** data, authorization and offline behaviour are tied to Google. Moving to AWS would mean rewriting them. Only `lib/firebase` and `features/*/data` may use the SDK, which limits how much.
- **Trade-off:** Firebase Authentication processes account data in the United States, whatever region Firestore uses. The privacy notice must say so.
- **Dependencies:** `firebase` replaces `pg`, Drizzle, Better Auth, Nodemailer and Dexie. The rest of D-27 stands. No Firebase Analytics (D-10).

### D-34 Google sign-in uses a pop-up (Accepted)
Redirect sign-in needs the auth pages on our own domain in Safari and Firefox. Recheck pop-ups in an installed iOS app before F-10.

## Decisions from building v1.0, 21 December 2026

### D-35 The emulators run on Java 25 (Accepted)
`firebase-tools` 16 refuses older Java, so the emulator image installs `openjdk25-jre-headless`.

### D-36 Each change is kept in localStorage until Firestore has stored it (Accepted)
Firestore stores a change on the device a few milliseconds after it is made. A tab closed or reloaded in that time lost it in about one test run in six, including the one-tap episode. Asking before leaving did not help, because the page's scripts are paused while the browser asks. So the write layer first copies each change into localStorage, which is written at once, and removes the copy when Firestore has stored it. Copies left by a closed page are sent again when the app next opens; a creation Firestore did store is skipped. The copies are health data on the device, like Firestore's own copy, and sign-out removes them with the other `thanal:` keys.

### D-37 Supporting packages added in v1.0 (Accepted)
`recharts` and `lucide-react`, as D-19 planned. Development only: Testing Library and `jsdom` for component tests, `@axe-core/playwright` for accessibility checks.

### D-38 Content Security Policy (Accepted)
Scripts need a nonce made per request in `proxy.ts`; the browser may connect only to this site and Firebase. Styles allow inline attributes, because the dialog and chart components position themselves with them, and styles cannot run code.

### D-39 Behaviour chosen while building (Accepted)
- A past episode defaults to "Ended, not sure when", which claims nothing.
- History keeps its view, month and filters in memory only while the app is open, never in the URL. Its date filter includes episodes that overlap the range.
- Search needs every word, and ignores case, accents and variant Malayalam spellings.
- Insights ranges are whole calendar months ending today. Medications are grouped by the name logged with each dose and sorted by name, never ranked.
- A medication typed in the dose sheet takes the typed dose as its usual dose.
- "Add details" is not offered while an episode is ongoing.
- The theme is also kept on the device (`thanal-theme`), so the page never flashes the wrong theme. It contains no health data and is kept at sign-out.

### D-40 Google sign-in and unverified accounts (Proposed, decide before M9)
SEC-12 is not fully met by Firebase's defaults. With one account per address, a Google sign-in with a Gmail address takes over an unverified password account of the same address and removes its password; the owner then sees any records the other person made. Options: require verification before logging for password accounts, or accept the risk for a private beta.

## Decisions from building v1.1 to v1.3, 21 December 2026

### D-41 Check-ins: one record a day, merged by answer, and counted as yes only (Accepted)
- **Same day on two devices:** the record's ID is its date. Answers are optional fields, and a device that has not seen the day merges its answers into it, so each device keeps the other's. Two answers to the same question: the later sync wins.
- **Day counts:** a check-in that says headache or migraine adds its day to headache days, and to migraine days for a migraine. One that says no removes nothing, because an episode is a record too. Figures say how many days come only from check-ins.
- **"Days reported without headache"** are check-ins that say no, on days with no episode. Nothing else is ever called headache-free (D-03).
- **Questions shown:** `checkInFactorIds` lists the built-in questions shown. The user's own questions show unless archived.

### D-42 Fields added after v1.0 are optional in the rules (Accepted)
Episodes, medications, doses and profiles may lack the fields added in v1.1 to v1.3, and the app reads a missing one as "not recorded". So v1.0 records stay valid and a browser still running v1.0 can keep saving. A later release may require them, after the app writes them everywhere. A partial schema fills in defaults, so updates send only the fields they change.

### D-43 The service worker is written by hand (Accepted)
`public/sw.js`, no library. Pages are fetched from the network first and kept for when there is none; build files are kept and served from the cache. Pages hold no health records, so nothing is cleared at sign-out. It is not registered in development.

### D-44 Detail keys (Accepted)
Pain locations, pain characteristics and aura types are fixed lists in `features/episodes/domain/details.ts`. Left and right are the person's own. The head map stores the same location keys as the list. Triggers and relief methods are custom options, like symptoms.

## Decisions from v1.4, 21 December 2026

### D-45 The head map is in quick logging, closed (Accepted, by the owner)
Quick logging had gained nothing since v1.0 (F-11). It now has one more closed row, "Where does it hurt?". The one-tap start, the first questions and their order are unchanged. Repeat the timing trial with it.

### D-46 One drawing for recording and looking back (Accepted)
`head-figure.tsx` holds one shape for each location key, and a test checks that none is missing. Recording, Insights and the report all use it. "Both sides" sets the two existing side keys, so nothing new is stored. On the maps that look back, every shade has its count written on it and the same figures in a list.

### D-47 "Days reported without migraine", never "migraine-free" (Accepted)
Only an explicit No in a check-in counts, and only if no migraine or "not sure" episode touches the day.

### D-48 Severity on the calendar is one to three bars (Accepted)
Not red to green (see the UI guidelines). Nothing is drawn when severity was not recorded; "no pain" is only in the spoken label and the day's list.

## Decisions from the lavender and sage redesign, 21 December 2026

### D-49 Lavender and sage, as pale fills with darker inks (Superseded by D-56)
The owner's palette replaces the green. Its pastels are fills only; darker shades of the same hues carry text, icons, outlines and data. The first data pair was too alike to tell apart, so `migraine` and `headache` were made stronger until they passed the separation checks for full-colour and colour-blind sight. The green stays slightly below the usual vividness floor for charts on purpose; stripes and rings back it up.

### D-50 A slider and number buttons for severity (Accepted, by the owner)
Supersedes "not a slider" in D-07. The buttons stay for the reason given there. The slider saves only when let go, shows "Not recorded" with a hollow thumb, and lets a vertical swipe scroll the page without changing the answer.

### D-51 `motion` for animation (Accepted, by the owner)
Loaded in its smaller form (`LazyMotion`). At most 150 ms, position and size only, nothing under reduced motion.

### D-52 Trends show episodes, not averages (Accepted)
Averages of fewer than three values are hidden, so a monthly average line would be mostly gaps. Each dot is one episode; those without a value are counted in words. The comparison with last month uses the same days of each month and never says better or worse.

### D-53 Side navigation and two columns from 1024 px (Accepted)
The reading order is the same as on a phone.


### D-54 English and Malayalam, in Anek Malayalam (Accepted)
- **Decision:** the interface is in English and Malayalam, with `use-intl` and one message file per language under `src/lib/i18n/messages`. Code that shows words receives a `Text` (messages plus date formats), so domain functions stay plain TypeScript. The chosen language is a cookie, not part of the profile: the server needs it before sign-in and before records load. The type is Anek Malayalam, self-hosted with `next/font/local`, as two files split by `unicode-range`.
- **Why:** many people in Kerala read Malayalam more easily, especially when unwell. One family covering both scripts keeps mixed lines even; the system font rendered Malayalam in whatever face the device had, often much smaller than the English beside it. Self-hosting keeps the CSP at `font-src 'self'` and works offline.
- **Cost:** about 105 KB of fonts, preloaded on every page, since the language switch shows Malayalam everywhere. Translations need a fluent reviewer before release.
- **Answers:** Q-07.

### D-55 The public page is warm paper, sage and clay, with a display serif (Proposed, for the owner)
- **Decision:** the front page has its own token set, `.editorial` in `globals.css`: cream paper, sage inks, a deep forest band, and clay for marked places and migraine data (slate-teal for other headache). It uses the same token names as the app, so the app's own components shown there (quick log, head map, calendar marks, pain map) take these colours. Headings are Fraunces (soft cut) for English and Noto Serif Malayalam for Malayalam, self-hosted, loaded on this page only, with the Malayalam file fetched only when Malayalam is on screen. Body text stays Anek Malayalam (D-54). The signature drawing is a head in profile (`profile-head.tsx`) whose places are the app's own location keys; the app's front and back figure (D-46) is unchanged.
- **Why:** the brief asked for a warm, editorial look rather than lavender. Scoping it keeps D-49 in force inside the app until the owner chooses; adopting it everywhere is a matter of moving the `.editorial` values into `:root`.
- **Motion:** an exception to D-51 for this page only. Sections rise 20 px into place over 0.7 s the first time they are seen, and the hotspots breathe slowly. Only position moves, never opacity, so text is readable at once; under reduced motion nothing moves.
- **Cost:** about 62 KB more on the front page in English, 120 KB in Malayalam. Someone who signs up meets the lavender app, until the owner decides.
- **Sign-in pages:** sign in, create an account and reset password use the same colours and type (`auth-shell.tsx`), so the step from the front page is not a change of brand. The welcome page after sign-up belongs to the app and is unchanged.
- **Examples:** every figure on the page comes from one invented person's records (`example-records.ts`), shown through the app's own calendar logic, and labelled as an example.

### D-56 Warm paper, sage and clay everywhere (Accepted, at the owner's request)
- **Decision:** the palette D-55 gave the public pages is now the app's own: the tokens in `:root` in `globals.css`, and the scoped `.editorial` set is gone. The rule of D-49 stands: pale colours are fills, darker shades of the same hues carry text, icons, outlines and data. Data colours are clay for migraine and slate-teal for other headache, still backed by shape (filled dot or ring). The display serif is loaded on every page, and every page title uses it. App icons and logo files were regenerated in forest and sage (`scripts/brand-assets.mjs`).
- **Why:** the owner asked for Home to match the new front page. Sheets and dialogs are drawn outside the page, and the navigation is shared, so a palette for Home alone would have left them lavender; one set for the whole app is the only consistent choice.
- **Home:** the two actions sit together on a recessed "today" panel; this month's figures are three large numerals; the recent episodes are one list rather than three cards; a first visit shows the profile drawing beside its one sentence.
- **Cost:** contrast was rechecked for every text and fill pair (text 4.5:1, control 3:1). Screenshots in old documents show the lavender.

## Open questions

| ID | Question | Working default | Needed by |
|---|---|---|---|
| Q-02 | Is the app public at v1.0, or a private beta? Public use needs a privacy policy, terms and legal review. | Private beta first | M9 |
| Q-03 | What is the minimum age, given parental-consent rules for minors' health data? | 18+ | M1 |
| Q-04 | Should there be a static "when to seek urgent care" page? It needs review by a clinician. | Leave out until reviewed | M8 |
| Q-05 | Is Google sign-in needed in v1.0? | Yes, after email sign-in works | M1 |
| Q-06 | What monthly hosting budget is acceptable, including managed backups? | None assumed; the owner approves current prices | M9 |
| Q-07 | Is English-only acceptable for v1.0? | Answered by D-54: English and Malayalam | M2 |
| Q-08 | What are the final logo and domain? | Text wordmark "Thanal" with തണൽ | M9 |
| Q-09 | Is "Trash/Thanal" the permanent project location? A folder with that name is easy to delete by mistake. | Move it and put it under git | M0 |
| Q-10 | Which sender name and domain for Firebase's account emails? | Firebase's default sender | M9 |
