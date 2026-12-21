# Privacy and Security

Thanal stores health information. These requirements apply from the first milestone. They are engineering requirements, not legal advice.

## What we store

| Data | Where | Why |
|---|---|---|
| Email, Google account ID, name and photo or password hash, sign-in times and IP address | Firebase Authentication, processed in the United States | Sign-in |
| Episodes, medication, symptoms, notes | Firestore | The product itself |
| Consent version and time, preferences | Firestore | Proof of consent, settings |
| A copy of the user's records | The user's browser | Offline use |
| Home's weather place: a rounded position (about 1 km) or a chosen town, and the last weather | The user's browser only; cleared at sign-out | The weather on Home, if the user allows their location or chooses a town (D-62) |
| Language, time format, theme, text size and reduced movement | The user's browser; kept after sign-out, and says nothing about health | Showing the app as chosen |

**Name and photo.** Google passes these to Firebase Authentication at sign-in; anyone can also set a name in Settings, which is kept by Firebase Authentication. Thanal shows them on Home and in Settings and never copies them into its records or exports (D-62).

**Weather.** Home asks the browser for the location once, the first time it opens on a device; nothing is sent until the user allows it or chooses a town. The browser sends a position rounded to two decimals, or a chosen town's, to Thanal's server, which asks Open-Meteo for the weather and OpenStreetMap's Nominatim for the town's name. Neither provider receives the user's IP address, account or any health data. Town searches go to Open-Meteo the same way. Nothing about the weather is logged or stored on the server.

**Not collected:** date of birth, gender, phone number, address, contacts, advertising identifiers or behavioural analytics. Location is not stored with the records or on the server; see Weather. Fonts are not loaded from third parties.

**Processors:** Google, for Firebase; Vercel, for hosting; Open-Meteo and OpenStreetMap, for Home's weather, which receive only a rounded position or a town's name from the server. Health records do not pass through Vercel. Firebase also sends the account emails, which never contain health content. The privacy notice must name the actual providers and region (D-28, Q-10).

## Security requirements

| ID | Requirement |
|---|---|
| SEC-1 | Every record is stored under the user's ID, and the rules compare that ID with the signed-in user |
| SEC-2 | Firestore refuses everything the rules do not name. Rules are deployed only from the repository, never edited in the console |
| SEC-3 | The rules validate every field and refuse unknown ones, even though the browser already did |
| SEC-4 | A new collection merges only with isolation tests |
| SEC-5 | No secrets in the repository or image; `.env*` is ignored except `.env.example` |
| SEC-6 | Sign-up, login and reset do not reveal whether an account exists. Email enumeration protection is on in Firebase |
| SEC-7 | Security headers: Content Security Policy, `frame-ancestors 'none'`, `nosniff`, HSTS, strict referrer policy |
| SEC-8 | Notes render as text; `dangerouslySetInnerHTML` is not used with user data |
| SEC-9 | No health content in URLs, server logs, console output or error reports. Request bodies are never logged |
| SEC-10 | Production access is limited to the owner, with two-factor authentication |
| SEC-11 | TLS on every connection; Google encrypts Firestore and its backups at rest |
| SEC-12 | Google sign-in never joins an existing account whose email is unverified, since someone else may have created it |
| SEC-13 | Resetting a password ends all other sessions |

## Isolation test matrix

For every collection, on the Firestore emulator:

- The owner can create, read, change and delete.
- Another user can do none of these, even with the record's ID.
- A signed-out request is refused.
- A user without consent cannot write records.
- A record cannot refer to another user's episode, medication or custom option.
- A path the rules do not name is refused.
- Unknown fields, wrong types and oversized values are refused.

## Threats

| Threat | Response |
|---|---|
| One user reads another's records | SEC-1 to SEC-4 |
| Someone picks up an unlocked phone | Sign-out clears the cache. An app lock may be considered later |
| Shared computer | A notice at sign-in; cache cleared on sign-out |
| Script injection | SEC-7, SEC-8, few dependencies |
| Account takeover | SEC-6, SEC-12, SEC-13, re-authentication before deletion |
| Automated abuse | Firebase's sign-in limits, App Check (decide in M8), an instance limit and budget alerts |
| Exported files leak | Warn that exports are unprotected; never upload them |
| Forged cross-site request | No cookies; requests carry a token that other sites cannot read |
| Compromised dependency | Lockfile, `npm ci`, dependency alerts, few packages |

## User rights

**Consent.** Explicit, before the first record, and versioned. A material change to processing asks again.

**Access and portability.** JSON with every record, plus CSV.

**Correction.** Every record can be edited.

**Deletion** (D-18, D-33):
1. Require a connection and re-authentication.
2. Delete every record, then the profile, then the Firebase account. It can be resumed if interrupted, so the user must stay until it finishes.
3. Clear this device's copy. Another device keeps its copy until it is next online, when its session ends; it must then clear the copy.

Backups still hold deleted data until they expire. The privacy notice must state how long, and a restored backup must have later deletions reapplied. There is no server in this path, so how to keep that list of deleted IDs must be decided before backups are switched on (M8).

## Safety language

| Do | Do not |
|---|---|
| "Recorded alongside 5 of 8 migraines" | "Caused 5 migraines" |
| "Possible trigger" | "Your trigger" |
| "Nothing recorded" | "Migraine-free" |
| "You recorded that it helped 3 times" | "This works for you" |
| "Discuss this with your doctor" in reports | Dose limits, warnings or advice |

The app must never appear to assess urgency. Any urgent-care content needs clinical review (Q-04).

## Before public release

- [ ] Isolation matrix passing against the release image and its migrations
- [ ] Privacy notice and terms published and legally reviewed
- [ ] Applicable law checked for target countries, such as India's DPDP Act and the GDPR's rules on health data
- [ ] Minimum age decided (Q-03)
- [ ] Backup retention decided and a restore rehearsed (Q-06)
- [ ] Deletion verified in every table
- [ ] Security headers verified on the live domain
- [ ] A contact address for privacy requests, and a written plan for handling a breach
