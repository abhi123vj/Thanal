# Feature Roadmap

What ships when, and why. Requirement IDs point to [PRD.md](PRD.md); build order is in [DEVELOPMENT_PLAN.md](DEVELOPMENT_PLAN.md).

## Release summary

| Release | Stage | Contents |
|---|---|---|
| **v1.0** | 1 | F-01 to F-10: the MVP |
| **v1.1** | 2 | F-11 richer episodes, F-12 possible triggers, F-13 opening offline |
| **v1.2** | 2 | F-14 daily check-in |
| **v1.3** | 2 | F-15 medication insight, F-16 head map and advanced reports |
| **v1.4** | 2 | Head map in quick log, Insights and reports (D-45, D-46); calendar severity; own dates, relief and days without migraine in Insights |
| **v2.x** | 3 | Weather, voice, wearables, cycle tracking, pattern analysis |
| **v3.x** | 4 | SaaS evaluation |

There are no dates; a solo project moves to the next release when the current one's acceptance criteria are met.

---

# v1.0: Personal tracker MVP

## F-01 Accounts and consent
- **Problem:** Health records must be private and available on any device.
- **Requirements:** AUTH-1 to AUTH-7, AUTH-9
- **Priority:** P0 (Google sign-in and email verification P1)
- **Depends on:** Project foundation
- **Acceptance criteria**
  - A new user can sign up, consent and reach Home; a returning user stays signed in.
  - No record can be written before consent.
  - Password reset gives the same response whether or not the account exists.
  - No user can read or write another user's data.
  - Deleting an account removes every row belonging to it.
- **Testing:** Isolation tests for `profiles`; deletion test; end-to-end sign-up, login, logout, reset and deletion; manual Google sign-in on iOS and Android.

## F-02 Quick logging
- **Problem:** During an attack, people cannot handle a form.
- **Requirements:** QL-1 to QL-9, EP-10
- **Priority:** P0 (EP-10 P1)
- **Depends on:** F-01
- **Acceptance criteria**
  - One tap on Home creates an ongoing episode with the right time, zone and local date.
  - Closing the app straight after the tap loses nothing.
  - Severity and two symptoms can be added within 15 seconds.
  - The whole flow works offline in an open app, and syncs without duplicates.
  - Undo removes the episode; a double tap creates only one.
  - An episode can be ended with one tap. One open for over 72 hours is queried but never closed automatically.
- **Testing:** Component tests; sync tests, including lost responses and two devices; end-to-end offline and reconnect test; isolation tests for `episodes`; timed trials with at least 3 people on real phones in dim light.

## F-03 Episode detail and past episodes
- **Problem:** Detail is easier to give after recovery, and memory of times is often imprecise.
- **Requirements:** EP-1 to EP-9
- **Priority:** P0 (EP-9 P1)
- **Depends on:** F-02
- **Acceptance criteria**
  - Every v1.0 field can be added, changed and cleared.
  - Three episodes on one day, two overlapping, remain separate.
  - Date-only, approximate and unknown-end episodes save and display honestly.
  - Edits to different fields on two devices both survive.
  - Deleting an episode keeps its doses.
- **Testing:** Unit tests for time validation and local dates, including midnight and daylight saving; component tests for the time editor; end-to-end add, edit and delete.

## F-04 Custom symptoms
- **Problem:** Migraine differs from person to person, and irrelevant options slow logging.
- **Requirements:** SYM-1 to SYM-3
- **Priority:** P0 (hiding P1)
- **Depends on:** F-02
- **Acceptance criteria**
  - Custom symptoms appear in quick log and detail.
  - Archived or hidden symptoms leave the pickers but stay readable in old records.
  - Frequently used symptoms come first.
- **Testing:** Unit tests for ordering and label lookup; isolation tests for `custom_options`.

## F-05 Medication log
- **Problem:** People need to remember what they took, when, and whether it helped.
- **Requirements:** MED-1 to MED-6, MED-10, MED-11
- **Priority:** P0 (notes P1)
- **Depends on:** F-02
- **Acceptance criteria**
  - A dose of a listed medication takes at most 3 taps from Home.
  - Doses can exist without an episode, and an episode can have several.
  - A dose logged by mistake can be corrected or deleted, without affecting its episode.
  - Renaming or archiving a medication leaves past doses unchanged.
  - No text suggests a medication, dose or limit.
- **Testing:** Isolation tests for both tables; component tests; end-to-end dose with and without an episode; wording review.

## F-06 Calendar and history
- **Problem:** People want to see at a glance what happened and find a particular attack.
- **Requirements:** HIS-1 to HIS-6
- **Priority:** P0 (search P1)
- **Depends on:** F-03, F-05
- **Acceptance criteria**
  - Calendar day marks follow D-06, including an episode that began in the previous month.
  - Migraine and headache days can be told apart in greyscale.
  - Filters combine correctly and can be cleared together.
  - A failed load is not shown as an empty history.
- **Testing:** Unit tests for day marking and filters; screen reader check of the calendar; test with 500 episodes.

## F-07 Statistics
- **Problem:** A list of attacks does not show how things are changing.
- **Requirements:** STA-1 to STA-8
- **Priority:** P0
- **Depends on:** F-06
- **Acceptance criteria**
  - Results match hand-calculated fixtures for every rule in the PRD.
  - Each average shows its basis, and is hidden below the minimum.
  - Episodes, migraine days and headache days are never mixed or mislabelled.
  - Every chart has an equivalent table.
- **Testing:** Unit tests on fixtures with gaps, unknown ends, ongoing episodes and month boundaries; comprehension check with 3 non-technical people.

## F-08 Reports and CSV
- **Problem:** Appointments are short, and recalling three months from memory is unreliable.
- **Requirements:** REP-1 to REP-5
- **Priority:** P0
- **Depends on:** F-07
- **Acceptance criteria**
  - The report contains every item in REP-2, and its figures match Insights.
  - It is legible on A4 and Letter, in black and white.
  - Notes can be excluded, and notes in Malayalam render correctly.
  - CSV opens correctly in Excel, LibreOffice and Google Sheets, and formulas in notes do not run.
- **Testing:** Unit tests for CSV; print spike on iOS Safari, Android Chrome and desktop; visual check with 1, 30 and 200 episodes.

## F-09 Data and account control
- **Problem:** People will only trust an app with health data if they can take it and leave.
- **Requirements:** AUTH-8, and AUTH-7 extended to all tables
- **Priority:** P0
- **Depends on:** F-01, F-05
- **Acceptance criteria**
  - The JSON file contains every record of every kind.
  - After deletion, no row for the user remains in any table, and every session has ended.
  - A signed-in second device clears its local copy at its next sync.
- **Testing:** A test that finds every table with a `user_id` column and checks it is empty after deletion; end-to-end deletion with two devices.

## F-10 Release quality
- **Problem:** An app that is slow, bright or inaccessible fails at the moment it is needed.
- **Requirements:** NFR-1 to NFR-10
- **Priority:** P0
- **Depends on:** All of the above
- **Acceptance criteria**
  - Every NFR is met, and the pre-release list in the privacy document is complete for the chosen audience.
  - The app can be installed to a phone's home screen.
  - The built image passes the end-to-end tests on the Firebase emulators, with no cloud account.
  - A rollback and a restore have both been rehearsed.
- **Testing:** Automated accessibility scan, manual screen reader and zoom checks, performance measurement on a mid-range phone.

---

# v1.1: Richer episodes

## F-11 Location, characteristics, aura, relief and side effects
- **Problem:** Some users and clinicians need a fuller description of an attack.
- **Requirements:** EP-11 (list), EP-12, EP-13, EP-14, MED-7
- **Priority:** P1
- **Depends on:** F-03, F-05
- **Acceptance criteria:** All are optional sections in the detail view only; quick log gains no steps; v1.0 records open unchanged.
- **Testing:** Migration tests from v1.0; validation tests for new fields; repeat of the quick-log timing trial.

## F-12 Possible triggers
- **Problem:** People want to notice what tends to come before an attack.
- **Requirements:** TRG-1 to TRG-3
- **Priority:** P1
- **Depends on:** F-04
- **Acceptance criteria:** Triggers can be recorded and customized; frequencies are shown as "recorded alongside", never as causes.
- **Testing:** As for F-04, plus a wording review.

## F-13 Opening the app offline
- **Problem:** An attack may start where there is no signal and the app is closed.
- **Requirements:** Extends QL-7
- **Priority:** P1
- **Depends on:** F-02
- **Acceptance criteria:** An installed, signed-in app opens and logs in airplane mode; updates never leave the user on a broken old version.
- **Testing:** Cold offline start on iOS and Android; update test between two deployed versions.

# v1.2: Daily check-in

## F-14 Daily check-in
- **Problem:** Episodes alone cannot show ordinary days, so there is nothing to compare attacks with.
- **Requirements:** CHK-1 to CHK-4
- **Priority:** P1
- **Depends on:** F-04, and a decision on combining check-ins with day counts
- **Acceptance criteria:** Off by default; completed in under 20 seconds; one per day; a missed day is never mentioned.
- **Testing:** Constraint test for one check-in per day; sync test for two devices creating the same day; unit tests for combined day counts; timed trial.

# v1.3: Medication insight and advanced reports

## F-15 Medication insight
- **Problem:** People and clinicians want an overview of recorded response to each medication.
- **Requirements:** MED-8, MED-9
- **Priority:** P1
- **Depends on:** F-05, F-07
- **Acceptance criteria:** Shows counts of the user's own answers and how many doses had none; does not rank medications.
- **Testing:** Fixture-based unit tests; wording review.

## F-16 Head map and advanced reports
- **Problem:** Location is easier to point at than describe, and follow-up visits need comparison with the previous period.
- **Requirements:** EP-11 (map), REP-6
- **Priority:** P2
- **Depends on:** F-08, F-11, F-14
- **Acceptance criteria:** The map stores the same location IDs as the list and is fully usable by keyboard and screen reader; compared periods have equal length.
- **Testing:** Accessibility checks; unit tests for period comparison.

## Lavender and sage redesign
- **Problem:** The app looked plain, used one narrow column on a desktop, and showed no trend over time.
- **Added:** The new look (D-49), a severity slider beside the numbers (D-50), Home's six-month bars and calendar, pain and duration by episode and a comparison with last month in Insights (D-52), and a desktop layout (D-53).
- **Unchanged:** Records, rules, sync, addresses of pages and the one-tap start.

---

# v2.x: Intelligence and integrations

Candidates, not commitments. Each needs its own specification, privacy review and evidence of demand.

| Feature | Problem | Requirement | Priority | Depends on | Accept when | Test focus |
|---|---|---|---|---|---|---|
| F-17 Weather and pressure | Users suspect weather but cannot check | INT-1 | P2 | F-12 | Works with coarse location, by explicit consent, and is removable | Consent, missing data |
| F-18 Voice logging | Looking at a screen hurts | INT-2 | P2 | F-02 | An episode is logged by voice and confirmed; the user is told where audio is processed | Accents, noise |
| F-19 Pattern analysis | Users cannot weigh several factors by eye | STA-9 | P2 | F-14 | Shows sample size and uncertainty, and stays silent when data is thin | Synthetic data with no real pattern |
| F-20 Wearables | Entering sleep by hand is tedious | INT-3 | P2 | F-14 | Imports only chosen data and can be disconnected | Duplicates, revoked access |
| F-21 Cycle tracking | Some users relate attacks to their cycle | INT-4 | P2 | F-14 | Off by default, separately deletable, assumes no gender | Privacy, wording |

# v3.x: SaaS evaluation

| Feature | Question to answer first | Requirement | Priority |
|---|---|---|---|
| F-22 Subscriptions | Would people pay, and for what, without locking up their own records? | SAAS-1 | P2 |
| F-23 Clinician collaboration | Do clinicians want access, or is a PDF enough? | SAAS-1 | P2 |
| F-24 Multiple languages | Which languages do actual users need? | SAAS-1 | P2 |

These have no functional requirements or acceptance criteria yet, on purpose: writing them now would be guesswork. Logging, export and deletion must always stay free.
