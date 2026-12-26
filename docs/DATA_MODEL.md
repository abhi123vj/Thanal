# Data Model

Cloud Firestore holds the permanent records, and its SDK keeps a working copy in each browser so logging works offline (D-33).

```text
users/{uid}                      profile: consent and preferences
users/{uid}/episodes/{id}        migraine and headache episodes
users/{uid}/medications/{id}     the user's medication list
users/{uid}/medicationLogs/{id}  individual doses
users/{uid}/customOptions/{id}   the user's own symptoms, triggers, ...
users/{uid}/checkIns/{id}        daily check-ins (v1.2)
```

Accounts live in Firebase Authentication, not in Firestore.

The tables below keep the `snake_case` names and SQL types from the earlier PostgreSQL design. **In Firestore, use the `camelCase` names in the JSON examples**, with the types under Conventions.

Built-in symptoms, triggers and relief methods are constants in code, not rows. They are identical for everyone.

## Conventions

| Topic | Rule |
|---|---|
| Names | `camelCase` |
| Not recorded | `null` for single values, an empty array for lists. Never 0, "" or "unknown". Fields are always present |
| Instants (`timestamptz`) | Firestore `Timestamp` |
| Local dates (`date`) | `YYYY-MM-DD` string, never converted through a JavaScript `Date` |
| Record IDs | UUID, generated in the browser and used as the document ID |
| Enumerations | String, checked by the rules |
| `CHECK` | A condition in the rules |

**Common fields** on every record: `createdAt` and `updatedAt`, set to the server's time.

## Time

| Precision | Instant | Local date |
|---|---|---|
| `exact` | As entered | Derived from it |
| `approximate` | Best estimate | Derived from it |
| `dateOnly`, start | Local noon, for sorting only; never displayed | As entered |
| `dateOnly`, end | `NULL` | As entered |

Ending an episode with no known time or date sets `status` to `ended` and leaves every end column null.

## Profile, `users/{uid}`

**Purpose:** consent and preferences. Created when the user consents; without it the rules must refuse health records.

| Column | Type | Required | Notes |
|---|---|---|---|
| `consent_version` | text | Yes | |
| `consented_at` | timestamptz | Yes | Set by the server |
| `theme` | text | Yes | `system`, `light`, `dark`. A new profile takes the theme on screen, `light` unless changed (D-72) |
| `hidden_option_ids` | text[] | Yes | Built-in options the user hid; at most 100 |
| `check_in_enabled`, `check_in_factor_ids` | boolean, text[] | v1.2 | |

**Relationships:** one per account.

```json
{
  "consentVersion": "2026-12",
  "consentedAt": "2026-12-21T09:00:00Z",
  "theme": "light",
  "hiddenOptionIds": ["smell_sensitivity"]
}
```

**Validation:** hidden IDs must be built-in options.

## episodes

**Purpose:** one attack. Any number may share a date.

| Column | Type | Required | Notes |
|---|---|---|---|
| `type` | text | Yes | `migraine`, `headache`, `unsure` |
| `status` | text | Yes | `ongoing`, `ended` |
| `start_at` | timestamptz | Yes | |
| `start_precision` | text | Yes | `exact`, `approximate`, `dateOnly` |
| `start_date` | date | Yes | Local date |
| `end_at` | timestamptz | Nullable | |
| `end_precision` | text | Nullable | As for start |
| `end_date` | date | Nullable | Local date |
| `time_zone` | text | Yes | IANA name, used for both start and end |
| `pain_peak` | smallint | Nullable | 0–10, worst pain |
| `symptom_ids` | text[] | Yes | Built-in keys or custom option UUIDs |
| `impact` | text | Nullable | `normal`, `reduced`, `mostly_stopped`, `in_bed` |
| `notes` | text | Nullable | At most 2,000 characters |
| `details_dismissed` | boolean | Yes | Hides the "Add details" prompt |
| `pain_location_ids`, `pain_quality_ids`, `trigger_ids` | text[] | v1.1 | |
| `aura` | jsonb | v1.1 | `{ present: "yes" / "no" / "unsure", typeIds: string[] }` |
| `relief_methods` | jsonb | v1.1 | Array of `{ id, helped: "no" / "some" / "yes" / null }` |
| `updates` | jsonb | v1.5 | At most 100 timed observations, `{ id, at, pain, symptomIds, painLocationIds, note }` (D-60). `pain` 0–10 or null; `note` at most 500 characters |
| `warning` | jsonb | v1.7 | What was noticed before the start (D-71): `{ present: "yes" / "no" / "unsure", signIds: string[], lead: "under_1h" / "1h_to_6h" / "6h_to_24h" / "over_24h" / null }`. Signs, at most 30, and `lead` only with "yes" |

**Relationships:** doses refer to an episode. Option IDs refer to code constants or `custom_options`.

```json
{
  "type": "migraine",
  "status": "ended",
  "startAt": "2026-12-20T16:30:00Z",
  "startPrecision": "exact",
  "startDate": "2026-12-20",
  "endAt": "2026-12-20T21:00:00Z",
  "endPrecision": "approximate",
  "endDate": "2026-12-21",
  "timeZone": "Asia/Kolkata",
  "painPeak": 7,
  "symptomIds": ["nausea", "light_sensitivity", "3f0c1c0e-6f0f-4c39-9a55-0d8e4b8f7a21"],
  "impact": "in_bed",
  "notes": null,
  "detailsDismissed": false
}
```

This episode ran from 22:00 to about 02:30 local time, so it counts for both 20 and 21 December.

**Validation**
- `ongoing` requires all end columns to be null. *(also a `CHECK`)*
- `end_date` is not before `start_date`. *(also a `CHECK`)*
- If neither precision is `dateOnly` and `end_at` is set, `end_at` is not before `start_at`. *(also a `CHECK`)*
- `start_date` is not after today in `time_zone`.
- For exact and approximate times, the local date matches the instant in `time_zone`.
- Every symptom ID is built in or belongs to this user. At most 50.
- An update never changes an earlier one. `painPeak` rises with a higher update and never falls by itself (D-60). It is raised to the highest update when records are read, as older records may hold a lower one (D-70). The rules check only that `updates` is a list of at most 100; the app checks each entry.
- The UI asks for confirmation above 72 hours. There is no maximum length, because some headaches last for months.

## medications

**Purpose:** the reusable list that makes logging a dose quick.

| Column | Type | Required | Notes |
|---|---|---|---|
| `name` | text | Yes | 1–100 characters |
| `category` | text | Yes | `acute`, `preventive`, `other` |
| `usual_dose` | text | Nullable | Free text, at most 60 characters. Not interpreted |
| `archived` | boolean | Yes | |
| `started_on`, `stopped_on` | date | v1.3 | |

**Relationships:** referenced by `medication_logs`.

```json
{ "name": "Example medication", "category": "acute", "usualDose": "1 tablet", "archived": false }
```

**Validation:** the name is trimmed and not empty. The UI warns about duplicate names but allows them. Medications are archived, not deleted.

## medication_logs

**Purpose:** one dose. Independent of episodes.

| Column | Type | Required | Notes |
|---|---|---|---|
| `medication_id` | uuid | Yes | |
| `medication_name` | text | Yes | Copied when logged |
| `category` | text | Yes | Copied when logged |
| `dose` | text | Nullable | At most 60 characters |
| `taken_at` | timestamptz | Yes | |
| `taken_precision` | text | Yes | As for episode start |
| `taken_date` | date | Yes | Local date |
| `time_zone` | text | Yes | IANA name |
| `episode_id` | uuid | Nullable | |
| `effect` | text | Nullable | `none`, `some`, `good` |
| `notes` | text | Nullable | At most 500 characters |
| `side_effects` | text | v1.1 | At most 500 characters |

**Relationships:** one medication, and optionally one episode. The name and category are copied so that renaming a medication does not rewrite history. They change only when the person asks to correct past doses (D-70).

```json
{
  "medicationId": "0b8e7d52-8a0b-4a57-9a7a-5a4f4f0f6f11",
  "medicationName": "Example medication",
  "category": "acute",
  "dose": "1 tablet",
  "takenAt": "2026-12-20T17:00:00Z",
  "takenPrecision": "exact",
  "takenDate": "2026-12-20",
  "timeZone": "Asia/Kolkata",
  "episodeId": "c2a7f9b4-51f1-4c0d-8f39-2f6a1f0f9d3e",
  "effect": "some",
  "notes": null
}
```

**Validation:** `taken_date` is not in the future. When an episode is deleted, `episodeId` is set to null on its doses in the same batch.

## custom_options

**Purpose:** the user's own choices. One table covers the brief's custom symptoms, triggers, relief methods and tracking fields, because they share one shape.

| Column | Type | Required | Notes |
|---|---|---|---|
| `kind` | text | Yes | `symptom` in v1.0; `trigger` and `relief` in v1.1; `check_in_factor` in v1.2 |
| `label` | text | Yes | 1–40 characters |
| `archived` | boolean | Yes | |

**Relationships:** referenced by ID from episodes and check-ins.

```json
{ "kind": "symptom", "label": "Ringing ears", "archived": false }
```

**Validation:** `kind` cannot change. The client prevents duplicate labels; the rules accept them, since two offline devices may both add one. Options are archived, never deleted, so old records keep their labels. A rename applies to history, and the UI says so.

## Built-in options

Fields added after v1.0 may be missing from older records, and then read as "not recorded" (D-42).

| Kind | Keys |
|---|---|
| Symptoms | `head_pain`, `nausea`, `vomiting`, `light_sensitivity`, `sound_sensitivity`, `smell_sensitivity`, `dizziness`, `visual_disturbance`, `neck_stiffness`, `fatigue`, `brain_fog`, `difficulty_concentrating` |
| Triggers (v1.1) | `stress`, `lack_of_sleep`, `excess_sleep`, `dehydration`, `skipped_meal`, `certain_foods`, `caffeine_change`, `weather_change`, `screen_exposure`, `physical_exertion`, `hormonal_change` |
| Relief (v1.1) | `rest`, `dark_room`, `sleep`, `cold_compress`, `warm_compress`, `hydration`, `fresh_air`, `relaxation` (v1.4) |

Pain location, pain characteristic, aura type and warning sign keys are in `features/episodes/domain/details.ts` (D-44). Keys are permanent: labels may change, but a key is never reused or removed.

## check_ins (v1.2)

**Purpose:** an optional daily record. It is the only source of an explicit "no headache today".

| Column | Type | Required | Notes |
|---|---|---|---|
| `date` | date | Yes | Unique per user |
| `time_zone` | text | Yes | IANA name |
| `had_headache`, `had_migraine` | boolean | Nullable | |
| `wellbeing`, `sleep_quality`, `stress`, `hydration` | smallint | Nullable | 1–5 |
| `custom_factors` | jsonb | Yes | Option ID to integer 1–5; at most 20 |

**Relationships:** matched to episodes by date; no stored reference.

```json
{
  "date": "2026-12-21",
  "timeZone": "Asia/Kolkata",
  "hadHeadache": false,
  "hadMigraine": false,
  "wellbeing": 4,
  "sleepQuality": 3,
  "stress": 2,
  "hydration": null,
  "customFactors": {}
}
```

**Validation:** the document ID is the date. The date is not in the future. `hadMigraine` true with `hadHeadache` false is allowed, because migraine can occur without head pain. Answers may be missing, which means "not recorded", so two devices can merge theirs; counting and merging follow D-41.

## Queries and indexes

| Need | Query |
|---|---|
| Calendar and history | `episodes` by `startDate`, `medicationLogs` by `takenDate` |
| Ongoing episodes | `episodes` where `status` is `ongoing` |
| Doses by episode or medication | `medicationLogs` by `episodeId` or `medicationId` |

Each uses one field, which Firestore indexes by itself. An episode touches a range when `startDate <= rangeEnd` and its last counted day (D-06) is on or after `rangeStart`. Filters and search run in the browser.

## Isolation

[firestore.rules](../firestore.rules) is the only authorization layer.

1. Every path starts with `users/{uid}`, and rules compare it with `request.auth.uid`.
2. Anything the rules do not name is refused, so a forgotten collection fails closed.
3. Rules list the allowed fields and check their types and sizes. They cannot check every element of a list, so the app also validates what it reads.
4. References between records are IDs within the same user, so they cannot reach another user's data.

## Changes to the model

1. Browsers may run an old version for days. Add fields first and require them in a later release, in both rules and code.
2. Deploy rules that accept both versions before the app that needs them.
