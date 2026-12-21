# Privacy and Security

Thanal stores health information. These requirements apply from the first milestone. They are engineering requirements, not legal advice.

## What we store

| Data | Where | Why |
|---|---|---|
| Email, password hash or Google account ID, sessions (may include IP address and browser type) | PostgreSQL, auth tables | Sign-in |
| Episodes, medication, symptoms, notes | PostgreSQL | The product itself |
| Consent version and time, preferences | PostgreSQL | Proof of consent, settings |
| A copy of the user's records | The user's browser | Offline use |

**Not collected:** name, photo, date of birth, gender, phone number, address, location, contacts, advertising identifiers or behavioural analytics. Fonts are not loaded from third parties.

**Processors:** the hosting provider, the email provider (address and account emails only, never health content), and Google for people who choose Google sign-in. The privacy notice must name the actual providers and region (D-28, Q-10).

## Security requirements

| ID | Requirement |
|---|---|
| SEC-1 | The user ID always comes from the session. Every record query runs inside `withUser` |
| SEC-2 | Row-level security is enabled and forced on every record table. The app role cannot bypass it |
| SEC-3 | The server validates every field, and rejects unknown ones, even though the browser already did |
| SEC-4 | A new table merges only with isolation tests |
| SEC-5 | No secrets in the repository or image; `.env*` is ignored except `.env.example` |
| SEC-6 | Sign-up, login and reset do not reveal whether an account exists, and are rate limited |
| SEC-7 | Security headers: Content Security Policy, `frame-ancestors 'none'`, `nosniff`, HSTS, strict referrer policy |
| SEC-8 | Notes render as text; `dangerouslySetInnerHTML` is not used with user data |
| SEC-9 | No health content in URLs, server logs, console output or error reports. Request bodies are never logged |
| SEC-10 | Production access is limited to the owner, with two-factor authentication |
| SEC-11 | TLS on every connection, including to the database; managed encryption at rest for the database and backups |
| SEC-12 | Google sign-in never joins an existing account whose email is unverified, since someone else may have created it |
| SEC-13 | Resetting a password ends all other sessions |

## Isolation test matrix

For every record table, on real PostgreSQL:

- The owner can create, read, change and delete.
- Another user can do none of these, even with the record's ID.
- A signed-out request is refused.
- A user without consent cannot write records.
- A record cannot refer to another user's episode, medication or custom option.
- With the application's own user filter removed, row-level security still returns nothing.
- With `app.user_id` unset, every query returns nothing.
- Unknown fields, wrong types and oversized values are refused.

## Threats

| Threat | Response |
|---|---|
| One user reads another's records | SEC-1 to SEC-4 |
| Someone picks up an unlocked phone | Sign-out clears the cache. An app lock may be considered later |
| Shared computer | A notice at sign-in; cache cleared on sign-out |
| Script injection | SEC-7, SEC-8, few dependencies |
| Account takeover | SEC-6, SEC-12, SEC-13, re-authentication before deletion |
| Automated abuse | Rate limits, request size limits, an instance limit and budget alerts |
| Exported files leak | Warn that exports are unprotected; never upload them |
| Forged cross-site request | `SameSite` cookies and origin checks |
| Compromised dependency | Lockfile, `npm ci`, dependency alerts, few packages |

## User rights

**Consent.** Explicit, before the first record, and versioned. A material change to processing asks again.

**Access and portability.** JSON with every record, plus CSV.

**Correction.** Every record can be edited.

**Deletion** (D-26):
1. Require a connection and re-authentication.
2. In one transaction, record the user ID in `deleted_accounts` and delete the auth user. Every other table follows by cascade, and all sessions end.
3. Clear the browser store on this device. Other devices clear theirs at their next sync. A device that stays offline keeps its copy until then.

Backups still hold deleted data until they expire. The privacy notice must state how long, and a restored backup must have later deletions reapplied. To allow this, each deletion writes an audit log line with the user ID and date, and logs are kept at least as long as backups.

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
