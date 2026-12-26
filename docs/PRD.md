# Product Requirements

Requirement IDs are stable and are referenced by the roadmap, plan and tests. **Release** says when each one ships. Reasons behind scope choices are in [DECISIONS.md](DECISIONS.md).

Priority: **P0** the release cannot ship without it. **P1** expected, may slip if necessary. **P2** later.

## Terms

| Term | Meaning |
|---|---|
| Episode | One continuous attack recorded by the user |
| Ongoing | The user has not marked the episode as ended |
| Migraine day / headache day | Local calendar days, counted as defined in D-06 |
| Not recorded | The user gave no answer. Displayed as such, and excluded from averages |

## Authentication and account

| ID | Requirement | Release | Priority |
|---|---|---|---|
| AUTH-1 | Register with email and password | v1.0 | P0 |
| AUTH-2 | Log in, log out, and stay signed in between visits | v1.0 | P0 |
| AUTH-3 | Reset a forgotten password by email, without revealing whether an account exists | v1.0 | P0 |
| AUTH-4 | Sign in with Google | v1.0 | P1 |
| AUTH-5 | Each user can reach only their own records, enforced by the server and the database | v1.0 | P0 |
| AUTH-6 | Give explicit consent to storing health data before the first record; store its version and time | v1.0 | P0 |
| AUTH-7 | Delete the account and all records, after re-authentication | v1.0 | P0 |
| AUTH-8 | Download all data as JSON | v1.0 | P0 |
| AUTH-9 | Email verification is sent but does not block logging | v1.0 | P1 |

## Quick logging

| ID | Requirement | Release | Priority |
|---|---|---|---|
| QL-1 | One tap on the home screen creates an ongoing episode with the current time | v1.0 | P0 |
| QL-2 | The episode is saved before any question is shown | v1.0 | P0 |
| QL-3 | Optionally set severity (0–10) with one tap | v1.0 | P0 |
| QL-4 | Optionally toggle symptoms, most used first | v1.0 | P0 |
| QL-5 | Optionally change the type, or say it started earlier | v1.0 | P0 |
| QL-6 | Undo a start made by mistake | v1.0 | P0 |
| QL-7 | Works without a connection while the app is open, and syncs later | v1.0 | P0 |
| QL-8 | Close at any point without losing anything | v1.0 | P0 |
| QL-10 | Optionally mark where it hurts on the head map, in a row that is closed until tapped (D-45) | v1.4 | P1 |
| QL-9 | End an ongoing episode with one tap from home, using the current time by default | v1.0 | P0 |

## Episodes in detail

| ID | Requirement | Release | Priority |
|---|---|---|---|
| EP-1 | Edit any field of any episode at any time | v1.0 | P0 |
| EP-2 | Add an episode from the past | v1.0 | P0 |
| EP-3 | Record several episodes per day, including overlapping ones, without overwriting | v1.0 | P0 |
| EP-4 | Mark a time as exact, approximate, or date only | v1.0 | P0 |
| EP-5 | End an episode without knowing when it ended | v1.0 | P0 |
| EP-6 | Record daily activity impact | v1.0 | P0 |
| EP-7 | Add notes, up to 2,000 characters | v1.0 | P0 |
| EP-8 | Delete an episode after confirmation; its medication records are kept | v1.0 | P0 |
| EP-9 | Offer "Add details" on recent sparse episodes, with a way to dismiss it for good | v1.0 | P1 |
| EP-10 | Ask about an episode still ongoing after 72 hours, without closing it | v1.0 | P1 |
| EP-11 | Record pain location from a list (v1.1), then on a head map (v1.3) | v1.1, v1.3 | P1 |
| EP-12 | Record pain characteristics, such as throbbing or pressing | v1.1 | P1 |
| EP-13 | Record aura presence and type | v1.1 | P1 |
| EP-14 | Record relief methods and whether each helped | v1.1 | P1 |
| EP-15 | Record whether any signs were noticed before an episode, which, and how long before the first came. Counted, never called a prediction (D-71) | v1.7 | P1 |

## Medications

| ID | Requirement | Release | Priority |
|---|---|---|---|
| MED-1 | Keep a personal list: name, category (acute, preventive, other), usual dose as free text | v1.0 | P0 |
| MED-2 | Log a dose with a time, with or without an episode | v1.0 | P0 |
| MED-3 | Log several doses, including several in one episode | v1.0 | P0 |
| MED-4 | Optionally answer "Did it help?" for a dose, then or later | v1.0 | P0 |
| MED-5 | Add notes to a dose | v1.0 | P1 |
| MED-6 | Archive a medication without altering its history | v1.0 | P0 |
| MED-7 | Record side effects for a dose | v1.1 | P1 |
| MED-8 | Record when a preventive medication was started and stopped | v1.3 | P1 |
| MED-9 | Summarize recorded effectiveness for each medication | v1.3 | P1 |
| MED-10 | Never suggest a medication, dose, or limit | All | P0 |
| MED-11 | Edit or delete a logged dose at any time | v1.0 | P0 |

## Symptoms and triggers

| ID | Requirement | Release | Priority |
|---|---|---|---|
| SYM-1 | Built-in list: head pain, nausea, vomiting, sensitivity to light, sound and smell, dizziness, visual disturbances, neck stiffness, fatigue, brain fog, difficulty concentrating | v1.0 | P0 |
| SYM-2 | Add, rename and archive custom symptoms | v1.0 | P0 |
| SYM-3 | Hide built-in symptoms that are not relevant | v1.0 | P1 |
| TRG-1 | Built-in list: stress, lack of sleep, excessive sleep, dehydration, skipped meals, certain foods, caffeine changes, weather changes, screen exposure, physical exertion, hormonal changes | v1.1 | P1 |
| TRG-2 | Add, rename, archive and hide triggers, as for symptoms | v1.1 | P1 |
| TRG-3 | Always call them "possible triggers" and present them as associations | v1.1 | P0 |

## Daily check-in

| ID | Requirement | Release | Priority |
|---|---|---|---|
| CHK-1 | Opt in to a check-in; off by default | v1.2 | P0 |
| CHK-2 | Record headache or migraine (yes or no), wellbeing, sleep quality, stress and hydration, each optional | v1.2 | P0 |
| CHK-3 | Choose which questions appear, and add custom factors | v1.2 | P1 |
| CHK-4 | One check-in per day, editable; missed days are never flagged | v1.2 | P0 |

## Calendar and history

| ID | Requirement | Release | Priority |
|---|---|---|---|
| HIS-1 | Monthly calendar that distinguishes migraine days from other headache days without relying on colour alone | v1.0 | P0 |
| HIS-2 | Select a day to see its episodes and doses | v1.0 | P0 |
| HIS-3 | List episodes, newest first, and open any of them | v1.0 | P0 |
| HIS-4 | Filter by date range, severity and type | v1.0 | P0 |
| HIS-5 | View medication history | v1.0 | P0 |
| HIS-7 | Show the highest recorded severity of each day on the calendar, by shape and in words | v1.4 | P1 |
| HIS-6 | Search notes, symptoms and medication names within the selected range | v1.0 | P1 |

## Statistics

| ID | Requirement | Release | Priority |
|---|---|---|---|
| STA-1 | Episode count, migraine days and headache days per month, clearly separated | v1.0 | P0 |
| STA-2 | Average and maximum recorded severity | v1.0 | P0 |
| STA-3 | Average duration of episodes with known start and end times | v1.0 | P0 |
| STA-4 | Days with medication and number of doses, per medication | v1.0 | P0 |
| STA-5 | Symptom frequency | v1.0 | P0 |
| STA-6 | Monthly trend chart, with a text alternative | v1.0 | P0 |
| STA-7 | Show the basis of each average, for example "from 6 of 9 episodes" | v1.0 | P0 |
| STA-8 | Months before the first record show "no data", and the current month is marked "so far" | v1.0 | P0 |
| STA-10 | Choose own dates for Insights, as for reports | v1.4 | P1 |
| STA-11 | Show where pain was recorded on the head map, with counts | v1.4 | P1 |
| STA-12 | Relief methods used, with the answers to "Did it help?" | v1.4 | P1 |
| STA-13 | Days reported without migraine, only from explicit answers | v1.4 | P1 |
| STA-9 | Compare check-in factors with episodes as associations, with minimum data thresholds | v2.x | P2 |

### Calculation rules

| Statistic | Rule |
|---|---|
| Episode count | Episodes whose start date is in the range |
| Migraine and headache days | D-06, clipped to the range |
| Average severity | Mean of non-null values for episodes starting in the range. Hidden when fewer than 3 have values; the individual values stay visible in history |
| Maximum severity | Highest non-null value, shown from 1 value upward |
| Average duration | Mean of end minus start where neither is date-only. Approximate times are included. Hidden below 3 |
| Symptom frequency | Episodes with the symptom, over episodes with any symptom recorded |
| Pain location, relief | Episodes with the place or method, over episodes with any recorded. Relief is listed by name, never ranked |
| Days reported without migraine | Check-ins that answer No to migraine, on days no migraine or "not sure" episode touches. An unanswered day never counts |
| Severity of a day | Highest non-null value of the episodes counted for that day. An episode over several days has one value, shown on each |
| Medication days | Distinct local dates with at least one dose |
| Median and longest duration | Same episodes as average duration; median hidden below 3 |
| Comparison | Same days of the months before, or the same number of days before own dates. No change when the earlier period has no records or began before the first record. Percentage only from 10 in the earlier period (D-69) |
| Months with nothing recorded | Empty, not 0, unless a dose or check-in is recorded that month |
| Patterns | Only from 5 or more episodes, with the thresholds in D-69 |

## Reports and export

| ID | Requirement | Release | Priority |
|---|---|---|---|
| REP-1 | Create a PDF report for a chosen date range | v1.0 | P0 |
| REP-2 | Report contains: range, migraine and headache days, episode count, severity, duration, symptoms, medications and effectiveness, activity impact, notes | v1.0 | P0 |
| REP-3 | Notes can be left out of the report | v1.0 | P0 |
| REP-4 | Export episodes and doses as CSV files | v1.0 | P0 |
| REP-5 | State that data is self-reported and that blanks mean "not recorded" | v1.0 | P0 |
| REP-7 | Add the head map with counts, and a summary of relief methods | v1.4 | P1 |
| REP-8 | Show every recorded answer as it was recorded, and say where a figure may be incomplete (D-70) | v1.6 | P0 |
| REP-9 | Before sharing, point to records that are missing an answer or contradict themselves (D-70) | v1.6 | P1 |
| REP-6 | Add triggers, locations, check-ins and period comparison | v1.3 | P2 |

## Later capabilities

| ID | Requirement | Release |
|---|---|---|
| INT-1 | Weather and barometric pressure, with explicit location consent | v2.x |
| INT-2 | Voice-based logging | v2.x |
| INT-3 | Wearable integrations | v2.x |
| INT-4 | Optional menstrual cycle tracking, off by default | v2.x |
| SAAS-1 | Evaluate subscriptions, advanced analytics, clinician sharing, multiple languages | v3.x |

Signing in on several devices is already part of v1.0 through sync. The Stage 4 item "multi-device synchronization" is therefore treated as a possible packaging question, not a feature to build.

## Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-1 | Usable at 320 px width, one-handed, with quick-log targets of at least 48 × 48 px |
| NFR-2 | WCAG 2.2 AA; usable at 200% zoom, by keyboard and by screen reader |
| NFR-3 | Home is interactive in under 3 seconds on a mid-range phone over 4G; chart code is not in the home bundle |
| NFR-4 | A tap is acknowledged within 100 ms and never waits for the network |
| NFR-5 | Light, dark and system themes; no flashing, autoplay, sound or essential animation |
| NFR-6 | No health content in URLs, logs or error messages |
| NFR-7 | Current and previous major versions of Chrome, Safari, Firefox and Edge |
| NFR-8 | The app server runs unchanged on any container host. Accounts and records depend on Firebase (D-33) |
| NFR-9 | A failed release can be rolled back within 15 minutes without losing records |
| NFR-10 | Production data can be restored from backup, proved by a rehearsal |

## Out of scope for v1.0

Reminders and push notifications, the check-in, triggers, a head map, file uploads, native apps, sharing links, clinician accounts, payments, AI features, and starting the app from cold with no connection.
