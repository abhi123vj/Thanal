# Data Model

PostgreSQL holds the permanent records. Each browser keeps a working copy in IndexedDB so logging works offline. Only standard PostgreSQL features are used, with no provider-specific extensions (D-23).

```text
Auth library tables      user, session, account, verification
profiles                 consent and preferences, one per user
episodes                 migraine and headache episodes
medications              the user's medication list
medication_logs          individual doses
custom_options           the user's own symptoms, triggers, ...
check_ins                daily check-ins (v1.2)
deletions                IDs of deleted records, for sync
applied_mutations        IDs of changes already processed, for sync
deleted_accounts         IDs of deleted users, so their devices clear themselves
```

Built-in symptoms, triggers and relief methods are constants in code, not rows. They are identical for everyone.

## Conventions

| Topic | Rule |
|---|---|
| Names | `snake_case` in SQL, `camelCase` in TypeScript and JSON |
| Not recorded | `NULL` for single values, an empty array for lists. Never 0, "" or "unknown" |
| Instants | `timestamptz`; ISO 8601 UTC in JSON |
| Local dates | `date`; `YYYY-MM-DD` in JSON, never converted through a JavaScript `Date` |
| Record IDs | `uuid`, generated in the browser so records can be created offline |
| Keys | Primary key `(user_id, id)`. References between records include `user_id`, so a row can never point to another user's row |
| Enumerations | `text` with a `CHECK` constraint, which is easier to migrate than a PostgreSQL enum |
| Deletion | `user_id` references the auth user with `ON DELETE CASCADE` in every table |

**Common columns** on every record table, omitted from the tables below: `user_id text`, `id uuid`, `revision bigint`, `created_at timestamptz`, `updated_at timestamptz`. The server sets all of them except `id`.

Examples show the JSON form without the common columns.

## Time

| Precision | Instant | Local date |
|---|---|---|
| `exact` | As entered | Derived from it |
| `approximate` | Best estimate | Derived from it |
| `dateOnly`, start | Local noon, for sorting only; never displayed | As entered |
| `dateOnly`, end | `NULL` | As entered |

Ending an episode with no known time or date sets `status` to `ended` and leaves every end column null.

## Auth tables

**Purpose:** accounts, sessions, credentials and one-time tokens. Their shape is defined by the auth library (D-25), and its migrations are committed with ours. Thanal does not store the name or photo Google supplies. If the library requires a name, store an empty string.

## profiles

**Purpose:** consent and preferences. Created when the user consents; without this row the API accepts no health records.

| Column | Type | Required | Notes |
|---|---|---|---|
| `user_id` | text | Yes | Primary key; this table has no `id` |
| `consent_version` | text | Yes | |
| `consented_at` | timestamptz | Yes | Set by the server |
| `theme` | text | Yes | `system`, `light`, `dark` |
| `hidden_option_ids` | text[] | Yes | Built-in options the user hid; at most 100 |
| `revision_counter` | bigint | Yes | Latest revision for this user; see [Sync tables](#sync-tables) |
| `revision` | bigint | Yes | Revision of the last preference change; preferences sync like any record |
| `check_in_enabled`, `check_in_factor_ids` | boolean, text[] | v1.2 | |

**Relationships:** one per auth user.

```json
{
  "consentVersion": "2026-12",
  "consentedAt": "2026-12-21T09:00:00Z",
  "theme": "system",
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

**Relationships:** one medication, and optionally one episode. The name and category are copied so that renaming a medication does not rewrite history.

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

**Validation:** `taken_date` is not in the future. When an episode is deleted, the server sets `episode_id` to null on its doses in the same transaction and gives each a new revision, so other devices learn about it.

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

**Validation:** `kind` cannot change. The client prevents duplicate labels; the server accepts them, since two offline devices may both add one. Options are archived, never deleted, so old records keep their labels. A rename applies to history, and the UI says so.

## Built-in options

| Kind | Keys |
|---|---|
| Symptoms | `head_pain`, `nausea`, `vomiting`, `light_sensitivity`, `sound_sensitivity`, `smell_sensitivity`, `dizziness`, `visual_disturbance`, `neck_stiffness`, `fatigue`, `brain_fog`, `difficulty_concentrating` |
| Triggers (v1.1) | `stress`, `lack_of_sleep`, `excess_sleep`, `dehydration`, `skipped_meal`, `certain_foods`, `caffeine_change`, `weather_change`, `screen_exposure`, `physical_exertion`, `hormonal_change` |
| Relief (v1.1) | `rest`, `dark_room`, `sleep`, `cold_compress`, `warm_compress`, `hydration`, `fresh_air` |

Pain location, pain characteristic and aura type keys are defined in the v1.1 specification. Keys are permanent: labels may change, but a key is never reused or removed.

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

**Validation:** the date is not in the future. `hadMigraine` true with `hadHeadache` false is allowed, because migraine can occur without head pain. Two questions must be settled before v1.2: how check-ins merge with episode-based day counts, and how two devices creating the same date offline are reconciled.

## Sync tables

| Table | Columns | Purpose |
|---|---|---|
| `deletions` | `user_id`, `entity`, `record_id`, `revision`, `deleted_at` | Tells other devices to remove a record. Holds no health content |
| `applied_mutations` | `user_id`, `mutation_id`, `applied_at` | Makes a repeated request harmless. Rows older than 90 days may be removed |
| `deleted_accounts` | `deleted_user_id`, `deleted_at` | Lets the server tell a deleted account from an expired session. Holds no email or health data, and deliberately has no link to the auth user |

**Revisions.** Each write transaction first increments `profiles.revision_counter` for that user and stamps the result on every row it touches. The row lock puts one user's writes in order, so a device asking for "everything after revision N" cannot miss a change. A global sequence would not guarantee this.

## Browser store

IndexedDB, one database per user ID:

| Store | Contents |
|---|---|
| One per record table | Copies of the user's records |
| `outbox` | Changes not yet accepted by the server, in order |
| `meta` | Last revision received, schema version |

The sync protocol is in [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md#sync).

## Queries and indexes

Screens query the browser store. The server mainly serves "changes since", so it needs few indexes.

| Need | Index |
|---|---|
| Changes since a revision | `(user_id, revision)` on each record table and `deletions` |
| Doses of a deleted episode | `(user_id, episode_id)` on `medication_logs` |
| Browser: calendar and history | `startDate` on episodes, `takenDate` on doses |
| Browser: ongoing episodes | `status` |
| Browser: doses by episode or medication | `episodeId`, `medicationId` |

An episode touches a range when `startDate <= rangeEnd` and its last counted day (D-06) is on or after `rangeStart`. Filters and search run in the browser.

## Isolation

1. The API takes the user ID from the session, never from the request, and includes it in every query.
2. PostgreSQL row-level security repeats the check. Each transaction runs `set_config('app.user_id', …, true)`, and policies compare `user_id` with it. An unset value matches nothing.
3. The app connects as a role that does not own the tables and cannot bypass row-level security. A separate role runs migrations.

Every migration that creates a record table includes:

```sql
ALTER TABLE t ENABLE ROW LEVEL SECURITY;
ALTER TABLE t FORCE ROW LEVEL SECURITY;
CREATE POLICY owner_only ON t
  USING (user_id = nullif(current_setting('app.user_id', true), ''))
  WITH CHECK (user_id = nullif(current_setting('app.user_id', true), ''));
GRANT SELECT, INSERT, UPDATE, DELETE ON t TO thanal_app;
```

`nullif` matters: on a reused connection an unset value reads as an empty string, not null. There are no default grants, so a forgotten one fails closed. The roles `thanal_app` and `thanal_migrator` are created with the database, because their passwords are deployment secrets.

Auth tables and `deleted_accounts` are used without a session, so they have no such policies. Only the auth module may query them.

## Migrations

1. Migrations are SQL files in the repository, applied by a separate command, never on app start.
2. They must be compatible with the previous app version: add first, use next, remove in a later release. That is what makes a rollback safe.
3. Browsers may run an old version for days. The API must accept the previous version's requests.
4. IndexedDB changes use versioned upgrades and must preserve the outbox.
