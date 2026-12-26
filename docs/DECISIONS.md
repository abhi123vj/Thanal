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

## Decisions from the active migraine workspace, 22 December 2026

### D-60 Start opens a workspace, and updates are kept with their time (Accepted)
- **Decision:** **Start migraine** saves the episode in the tap (unchanged, QL-1) and opens `/track?id=…`, a page, not a sheet. It confirms "Tracking started 14:32" with **Undo**, then offers five optional quick questions as large tabs, one at a time: pain now (big numbers, no slider), where (the head map), symptoms, medication (one tap for the three most recent, the full form for others) and a short note. Below are **It's over**, a timeline ("So far") and **Add more details**, which opens the existing details page. After **It's over** the same page reviews the episode: the end can be corrected (**Ended earlier?**, **Not sure when**), the summary checked, or the end undone.
- **Updates:** a new optional episode field, `updates`, holds timed observations: `{ id, at, pain, symptomIds, painLocationIds, note }`. Taps within 5 minutes on the workspace join one update; later taps start a new one, so earlier observations are never changed by new ones. Any update can be corrected (time, pain, note) or removed from the timeline. Doses stay in `medicationLogs` and are shown in the timeline by their time, not copied.
- **Summary fields stay the source for History, Insights and Reports.** `painPeak` rises with a higher update and never falls by itself, so a worst pain entered by hand is kept; correcting or removing the update that set it brings it down to the highest left. Symptoms and places noted in an update are added to the episode's lists. Nothing else reads `updates`, so no statistic changed.
- **Not changed:** overlapping episodes stay allowed (EP-3): each has its own workspace. Nothing ends by itself (EP-10). The 72-hour question stays on Home.
- **Previous choices** are offered as "Last time: …, Add these", from the latest earlier episode that has any, and never selected unasked.
- **Voice:** not built in. Browsers' speech recognition sends audio to the browser maker's servers, which would add an unlisted processor of health content (PRIVACY_AND_SECURITY.md). The note says to use the keyboard's microphone, which every phone offers.
- **Offline:** one static page serves every episode, so the service worker keeps `/track` with `/home` at install (`sw.js` version 2) and Start works without a connection. Offline, the move to the workspace is a page load, so "started here" (the confirmation and Undo) is kept in sessionStorage for 30 minutes; sign-out clears it.
- **Refused changes** show as a small overlay at the top, "1 change not saved", which opens for the explanation, **Try again** and **Discard**. It never moves the page.
- **Order of release:** deploy the rules before the app. Rules from before this change list every allowed field, so they refuse any episode save that carries `updates`.

### D-61 Quick taps are sent together (Accepted)
- **Decision:** changes made in the workspace and on Home's episode card are shown in the same frame, but sent to Firestore 600 ms after the last tap (`use-episode-edits.ts`), as one write. Meanwhile the status says "Saving…", not "Saved."
- **Never lost:** hiding or leaving the page, a reload and unmounting send what is waiting at once; from then the outbox keeps it (D-36). **Undo** drops what is waiting before it deletes the episode.
- **Not delayed:** the start of an episode (one tap must survive closing the page at once), doses and notes, which already save after a pause.
- **Why:** a burst of taps made a write each, and each showed "Saved on this device" in turn; on a slow connection that was noise during an attack.

## Decisions from the personal Home header, 22 December 2026

### D-62 Home greets by name and shows the local weather (Accepted, at the owner's request)
- **Decision:** Home's heading is one header: "Good evening, Asha", today's date, a weather pill on the line under it, and at the side the language and theme switches with the account's avatar. The greeting has four parts of the day: morning 05:00–11:59, afternoon 12:00–16:59, evening 17:00–20:59, night 21:00–04:59. It follows Home's clock, which moves every minute and on return to the page.
- **Name and photo:** the sign-in account's own, from Firebase Authentication (this reverses the earlier rule that Thanal does not show Google's). Google accounts bring both; anyone can set or change a name under **Settings → Profile**, which updates the Firebase account (`updateProfile`), so Firestore, its rules and the export are unchanged. Without a name the greeting has none; without a photo the avatar shows initials. Photos are accepted only from `lh3.googleusercontent.com`, the one image host the CSP adds, and are loaded with no referrer. The avatar opens a menu with the name and email, **Profile and account** and **Settings**.
- **Weather provider:** Open-Meteo, which needs no key or account, with place search from its geocoding API, and the town at a position from OpenStreetMap's Nominatim. The browser asks this server (`/api/weather`, `/api/weather/places`), which asks the providers: they never see the person's IP address, the CSP's `connect-src` is unchanged, and a provider can be replaced in one file (`src/server/weather.ts`). Answers are cached by Next for 10 minutes (weather) and a day (place names). Open-Meteo's free service is for non-commercial use; setting `OPEN_METEO_API_KEY` moves to its paid service. Nominatim allows light use only; heavy use needs another reverse-geocoding provider.
- **Location:** asked once by Home itself, the first time it opens on a device with no weather set up (`thanal:weather-asked`), and never during an attack (changed at the owner's request; it was first asked only from a tap). If that is refused or dismissed, Home quietly shows **Show local weather**, which asks again from a tap; `Permissions-Policy` now allows `geolocation=(self)`. The position is rounded to two decimals (about 1 km) on the device, and kept only in this browser (`thanal:weather-place`, cleared at sign-out like the other `thanal:` keys), never in Firestore. Refused or unavailable, a sheet explains and offers a town search; the same sheet changes the place or stops the weather. If permission is later withdrawn, the stored position is forgotten. With permission granted, the position is refreshed silently on later visits.
- **States:** "Finding the weather" while loading; "Weather unavailable" opens the sheet with **Try again**; offline, the last weather (up to 6 hours old) is shown with its time when over 45 minutes old. It refreshes every 15 minutes while Home is open, on return to the page and when the connection comes back.
- **During an attack** (an ongoing episode) the pill shows the weather if it is set up, but **Show local weather** is not offered (UI rule 6).
- **Units:** Fahrenheit where the browser's first language has a region that reads it (US and a few others), Celsius elsewhere.
- **Not yet:** the weather is not saved with episodes, though it is a common trigger. Doing so would make location part of the health records and needs its own decision.
- **Open:** whether the consent text should name Open-Meteo and OpenStreetMap as recipients of a rounded position. `CONSENT_VERSION` is unchanged, because the weather is opt-in and sends no health data.

## Decisions from the end of an episode on Home, 22 December 2026

### D-63 An ended episode gets a quiet close (Accepted, at the owner's request)
- **Decision:** after **It's over**, Home's card changes from "Migraine since 14:32" to "It has passed", with a sun over hills in the corner that rises once, or the moon at night. The times are one line, "14:32 → 18:40 · 4 h 8 min". Screen readers hear it as a sentence.
- **Colours:** by the part of the day it ended in, the same four as the greeting (D-62): amber in the morning, sage in the afternoon, rose in the evening, slate blue at night (`data-sky` in `globals.css`). They carry no meaning.
- **Buttons:** **Ended earlier?** and **Not sure when** are two halves of one control, here and in the workspace's review. **Undo** is quiet, and **Done** is a deep fill, allowed here because the attack is over.
- **Limits:** flat, muted colours and one slow movement of position, none under reduced motion. No confetti, praise or scores: the drawing marks relief, not an achievement.

## Decisions from the sync indicator, 22 December 2026

### D-64 One quiet sync indicator, in place of "Saved." (Accepted, at the owner's request)
- **Decision:** one indicator, on every signed-in page, says "Synced", "Syncing…", "Waiting for connection" or "Sync needs attention", with an icon. It sits above the page on a phone and at the foot of the navigation from 1024 px. A tap opens the explanation and the last time everything was synced. "Saved.", "Saving…" and "Saved on this device. Will sync." are gone from every screen, and so is the overlay for refused changes (D-60). What a closed sheet did is still said once, as "Example logged, 14:32."
- **"Synced" needs the server's word:** every change made here is counted from the tap until the server answers it (`getWriteStatus()` in `lib/firebase/records.ts`), including deletions, which snapshot metadata does not show, and taps waiting to be sent (D-61). Every list must also be confirmed. The browser's online status is only ever used to say less. "Synced" appears 0.7 s late, so a run of taps is one spell of syncing.
- **"Waiting for connection"** shows when offline, or when nothing has been accepted for 10 s. Firestore retries temporary problems by itself, so there is no button. It says changes are kept on this device only if the browser gave Firestore storage.
- **"Sync needs attention"** means the server refused a change, which waiting does not fix. It stays in view while scrolling and offers **Try again** and **Discard**. Refused changes are now kept in localStorage (`thanal:refused:…`, cleared at sign-out), so closing Thanal no longer loses them.
- **Trying again** never puts an older value back over a newer one: a later edit or deletion removes what it replaces from the refused change. IDs are made in the browser, so nothing is created twice.
- **After a reload** Firestore sends what is left but does not report refusals. So a change stays in the outbox (D-36) until the server answers; at the next visit a new record the server does not have comes back as a refused change.
- **Known limit:** a refused *edit* of a record that already existed, answered only after a reload, is still undone without a message. It cannot be told from an edit that another device replaced.
- **Screen readers** hear trouble once, and its end. Ordinary syncing is silent.

## Decisions on times and pickers, 22 December 2026

### D-65 Times are 12-hour, or 24-hour by choice (Accepted, at the owner's request)
- **Decision:** every time on screen and in the printed report is written "2:30 PM", or "14:30" after **Settings → Time format → 24-hour**. It goes through `text.time()`, which sits with the language, so a component cannot pick its own format. AM and PM stay in English letters in Malayalam.
- **Kept** as the cookie `thanal-time-format`, like the language (D-54): for a year, renewed on every visit, and through signing out. The server's first paint is right. It belongs to the browser, not the account, so another device has its own choice.
- **Not changed:** what is stored, the JSON download, and spreadsheet files, whose times stay HH:MM so that they sort and calculate.
- **Durations** give minutes after a day too: "3 days 2 h 5 min".

### D-66 Our own date and time pickers (Accepted, at the owner's request)
- **Decision:** `DateField` and `TimeField` replace the browser's date and time inputs, which ignore the app's colours, its language and D-65. Tapping the field, or the down arrow, opens a panel: from the bottom on a phone, in the middle of a larger screen.
- **Calendar:** Monday first, arrow keys, **Today**, and the month name opens months and years. **Time:** AM or PM, hours and five-minute steps are all in view, with one minute less or more beside the time; no wheel to spin. Nothing changes until **Use this time**.
- **Typing still works** with a keyboard ("20/12/2026", "20 Dec 2026", "2:30 pm", "14:30"). `inputMode="none"` keeps a phone's keyboard away from the panel.
- **States**, shared with History's calendar: selected is the sage fill with an outline, today has a ring, hover is the pale sage, and days that cannot be chosen are faint.

## Decisions from the Settings redesign, 22 December 2026

### D-67 Settings is one page with seven sections (Accepted, at the owner's request)
- **Decision:** Profile, Language and region, Appearance and comfort, Your diary, Privacy and data, Account and security, Help and about. From 1024 px the list stays beside the open section; on a phone the list and a section replace each other. The lists, medications, check-in and reports keep their own pages.
- **One path:** a section is `/settings?section=…`, changed with `history.pushState`, not a page load. The service worker keeps one page per path, so every section opens offline, which signing out needs. From the list, Back returns to the list, not through every section visited.
- **Look:** hairlines and headings instead of cards. The only outlined block is deleting the account, last in Privacy and data.
- **Where a choice is kept** is said beside each group: "Kept on this device" or "Follows your account". Whether it has arrived is left to the sync indicator (D-64). A name is shown as saved only after Firebase accepts it; one typed but not saved survives moving around the app, and closing the page asks first.
- **New, on this device only:** text size (100, 112.5 or 125%, screen only) and **Reduce movement**, which adds to the device's own setting. Kept in localStorage as `thanal-text-size` and `thanal-motion`, applied before the first paint, and kept through signing out like the theme.
- **New, for the account:** a password-change link by email, the sign-in methods in use, when the account was made and when consent was given.
- **Left out, because nothing supports them:** notifications and reminders, a chosen date format or time zone, a contrast setting, changing the email address, linking a second sign-in method, uploading a photo, a support address, and terms or privacy pages (Q-02).

## Decisions from the History redesign, 22 December 2026

### D-68 History sums up a range, keeps the calendar plain, and shows each episode as a timeline (Accepted)
- **Summary** above the views: migraine days (unique days, D-06), episodes, average severity (from 3), recorded time (overlaps merged, open-ended and date-only episodes left out and counted) and days with medication. The last 30 days by default, or 90 days, 6 months or own dates. Each figure says its basis; links carry the range to Insights and the report without putting dates in the URL.
- **Calendar cell, kept simple:** the date, one mark (filled dot migraine, ring other headache, half-filled both), a background tint for the worst pain that day (three steps of the type's colour, so shape and words carry type and severity, never colour alone), and a small number only when a day has more than one episode ("9+" above 9). Today has a ring round the date; the selected day keeps its tint and gains a strong border. Durations, bars and continuity lines were tried in the cells and removed as clutter. The spoken label holds the full detail. No mark means nothing recorded, not a day without migraine.
- **Navigation:** previous and next, a month and year picker on the title, and **Today**, which selects today. The month line counts migraine days and episodes, or says "Nothing recorded this month".
- **Selected day:** episode count, how many began earlier, type counts, worst recorded pain as "8 of 10, severe", medication names and doses, symptoms, then each episode as its own entry and the day's doses.
- **List:** search over notes, symptoms, places, triggers and medication; filters for dates, type, severity, status, medication and symptom, each removable as a chip; sorting newest, oldest, longest or most severe, with unknowns last.
- **Medication view:** filter by dates, medication and category; "What you took" counts doses and the times "Did it help?" was answered yes, without claims about effect. Each dose links to its episode.
- **Episode page:** an overview (when, duration, worst pain, doses) and a timeline built only from what has a time: start, updates with pain up or down from before, doses with relief, end or "Still ongoing". What has no time is listed under "Recorded without a time"; nothing is invented. Back returns to History when the page was opened from there.

## Decisions from the Insights redesign, 22 December 2026

### D-69 Insights compares like with like, and says what it left out (Accepted)
- **Comparison:** a range of months is compared with the same days of the months before it: 1–22 December with 1–22 November, never a part month with a whole one. Own dates are compared with the same number of days just before. If nothing was recorded before the earlier period, it says "Not enough previous data to compare"; if recording began inside it, the figures are shown but no change is worked out.
- **Change:** the difference is a count ("2 fewer"). A percentage is added only for counts of at least 10 in the earlier period, and never for averages. Averages are compared as rounded on screen. Arrows are neutral; fewer migraine days is not shown as a reward.
- **Missing is never zero:** months before the first record are "No data"; months after it with nothing recorded are "Nothing recorded", and their counts are empty, not 0, unless a dose or check-in shows the diary was in use. Months beginning before the first record say "from" that date.
- **Hierarchy:** three figures lead (migraine days, headache days including migraine, episodes); severity, duration and medication follow as a list. Each states its basis.
- **Severity** is the highest pain of each episode, 0–10, split migraine and other. **Duration** shows the average, the median (from 3) and the longest, in bands under 1 h, 1–4, 4–12, 12–24 and over 24 h, each band including its lower bound. Ongoing, no-known-end and date-only episodes are left out and counted by reason.
- **"Your patterns"** shows only what the data plainly holds, from at least 5 episodes: a change of 2 or more migraine days between the two latest whole months, a severity band holding more than half, the median duration, and a symptom or place recorded in at least 3 of 5 or more answers with no tie. Nothing about causes.
- **Charts:** the chart library loads only when an "Over time" view is opened; everything else is HTML bars with a table beside them.
- **Report:** follows the Insights range, can leave out each episode, adds a completeness section, the comparison, severity and duration tables, dose times and pain noted along the way, and says it is not a diagnosis.

## Decisions from the record and report check, 26 December 2026

### D-70 The report says what was recorded, and shows where it cannot be sure (Accepted)
Every recorded field was followed from the tap to the report. These cases said something else, and changed. No stored field or Security Rule changed.
- **Worst pain** is never below a pain noted in an update. It is raised when records are read, and a lower answer is refused with the reason. Clearing it returns to the highest one noted.
- **Left open for over 72 hours:** **It's over** no longer saves "now" as the end, which added days of migraine that never were. The end stays "not known" until the person picks one, or taps **It ended just now**. (Changes D-60.)
- **Missing ends:** a day count says "at least" and why, beside the figure. Episodes from before the range that are still open are mentioned too.
- **Removing an update** also removes the symptoms and places only it added. (Changes D-60, where they stayed.)
- **Medication for attacks** is counted apart from preventive and other medication everywhere: Insights, History, the comparison and the report. A daily preventive used to give "30 days with medication". No limit or threshold is mentioned (MED-10).
- **Wrong name or category:** editing a medication can also correct the doses already logged, only when asked. Off by default, because a real change must not rewrite history.
- **Report:** lists episodes from before the range that reach into it; dates each reading taken on a later day; marks what was noted after the recorded end; lists preventives from the person's list even with no dose logged; leaves their single doses out of "Other doses", with a count; and can carry a name, typed for that copy and never stored. Leaving out notes now leaves out side effects too, as they are the person's own words.
- **After "It's over"** the review asks the worst pain overall, whether each medication helped and the effect on the day. All optional. Home's **Add details** opens the same review, and also looks for these two answers.
- **Check before sharing**, on the report page and never on paper, links to what contradicts itself or is missing. The report can be shared as it is.
- **Kept true by tests:** `report-document.test.tsx` lists every field of an episode and a dose with where the report shows it, so a new field does not compile until it is placed. It also compares the report with a separate count of made-up histories.
- **Consent text** said Thanal does not use the Google name and photo, but Home and Settings show them. The text is corrected. `CONSENT_VERSION` is unchanged: what is stored and why did not change.

## Decision on signs before an attack, 26 December 2026

### D-71 Signs before an attack are asked about afterwards, and never called a prediction (Accepted)
- **Why:** some people notice changes, such as yawning, a stiff neck or flashes, in the hours or days before. Seeing their own usual signs together can help them recognise one.
- **What is stored:** `warning` on the episode: yes, no or not sure; which signs, from a fixed list; and roughly how long before the start the first came. Everything is optional, and "no" is kept apart from "not recorded".
- **When it is asked:** in the review after **It's over**, and on the episode page. Never during an attack. Home does not ask for it again.
- **Aura stays its own answer.** Flashes and tingling are in the list because people look for them there, but neither answer fills in the other. "Check before sharing" points out an episode with "no aura" and flashes.
- **What it cannot say:** only signs before a recorded episode are known. Days with a sign and no attack are not recorded, so Insights and the report give counts, and say that this does not show a sign leads to an attack. No advice follows from a sign, on medication or anything else (MED-10).
- **Not yet:** noting a sign as it happens, with no attack; and own signs. A new kind of own option would show as unreadable in app versions still open.
- **Order of release:** deploy the rules before the app. Until then an answer here is refused. Starting an episode is not affected, as the field is written only once answered.

## Decision on the default theme, 27 December 2026

### D-72 Thanal starts in the light theme (Accepted)
- **Decision:** the owner chose light as the default, whatever the device is set to. It followed the device before.
- **Changing it:** one tap on the sun or moon on each page, or Settings, where "Same as this device" stays available. A choice made before signing up carries into the new account.
- **Existing accounts keep what they have.** Their profile says `system` whether or not they chose it, so changing it could turn a screen bright for someone who relies on dark.
- **Trade-off:** someone with a dark device sees a light page first, which can hurt during an attack. The switch is therefore on the public front page too.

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
