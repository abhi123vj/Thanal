# User Flows

IDs in brackets refer to [PRD.md](PRD.md). All flows are v1.0 unless marked.

## Screens

| Route | Purpose |
|---|---|
| `/` | Introduction; sends signed-in users to `/home` |
| `/login`, `/signup`, `/reset-password` | Authentication |
| `/welcome` | Consent, shown once |
| `/home` | Status, start button, recent episodes, month overview. Hosts the quick-log sheet |
| `/history` | Calendar, episode list and medication history |
| `/episodes/new` | Add a past episode |
| `/episodes/[id]` | View and edit an episode |
| `/insights` | Statistics and charts |
| `/reports` | PDF and CSV export |
| `/settings` | Theme, symptoms, medications, data, account |

Navigation (at the bottom on a phone, at the side on a desktop) has four items: Home, History, Insights, Settings. Reports is reached from Insights and Settings.

## 1. First use [AUTH-1, 4, 6, 9]

1. The user signs up with email or Google.
2. `/welcome` explains in plain words what is stored, where, and that Thanal is not medical advice. The consent box is not pre-ticked.
3. On **Agree and continue**, the profile is created and `/home` opens. There is no questionnaire or tour.

**Exceptions**
- Declining: nothing is stored. The user can sign out or delete the sign-in account.
- Email already in use: offer login and password reset.

## 2. Record an attack [QL-1 to QL-8]

1. On `/home`, tap **Start migraine**.
2. The episode is saved at once and a sheet opens: "Started 14:32. Saved."
3. Optional, in any order, each saved on tap:
   - Severity: ten numbers plus "No pain".
   - Symptoms: the six most used, then **More**.
   - **Where does it hurt?** opens the head map.
   - **Not a migraine?** changes the type.
   - **Started earlier?** offers 30 minutes, 1 hour, 2 hours, or a chosen time.
   - **Took medication** opens flow 5.
4. Tap **Done**, close the sheet, or lock the phone. Nothing is lost.

**Exceptions**
- Accidental start: **Undo** stays in the sheet and deletes the new episode. After the sheet closes, use Delete on the episode.
- Offline: the same flow, with "Saved on this device. Will sync." in place of "Saved."
- The server rejects the write: the entry stays on screen with an explanation and **Try again**. It is never dropped silently.
- Double tap: the button is disabled as soon as it is pressed, so one episode is created.

## 3. During and after an attack [QL-9, EP-5, EP-10]

1. While an episode is ongoing, `/home` leads with "Migraine since 14:32", **Update** and **It's over**. **Start another** is a smaller action below.
2. **It's over** ends the episode now, then offers **Ended earlier?** and **Not sure when**.
3. After 72 hours, the card asks "Is this still going on?" with **Still going** and **It's over**. Nothing closes automatically. **Still going** hides the question on that device for 24 hours.

With several ongoing episodes, each has its own card, newest first.

## 4. Add detail or fix a record [EP-1, 6, 7, 8, 9]

1. Open an episode from Home, the calendar or the list.
2. Sections in four groups: the attack (time, type, severity, impact), what it felt like (pain location, kind of pain, symptoms, aura, possible triggers), what helped (medication, other relief) and notes. Each is closed until needed and shows its current value or "Not recorded".
3. Changes save as they are made. Notes save after a pause in typing and when the field loses focus.
4. Start and end are saved together, and only when valid. Until then the error appears beside the field and the stored value is unchanged.

**Add details** appears on Home for an episode from the last 7 days that lacks severity, symptoms or an end. "Don't ask for this one" dismisses it for good.

**Delete** asks: "Delete this episode? Medication you logged will be kept."

## 5. Log medication [MED-1 to MED-5, MED-11]

1. Start from the episode sheet, an episode, or **Log medication** on Home.
2. Pick from the list, most recent first, or type a new name. Category defaults to acute and can be changed.
3. The dose is prefilled from the usual dose and the time is now. Tap **Save**.
4. Started from an episode, the dose is linked to it. Started from Home with an episode ongoing, the link is offered and can be removed.
5. "Did it help?" (No, A little, Yes) can be answered on the dose at any time. There is no notification.
6. Tapping a logged dose opens it for editing. Deleting it asks for confirmation and leaves the episode unchanged.

## 6. Add a past episode [EP-2, EP-3, EP-4]

1. From History, tap **Add past episode**, or select a day on the calendar and tap **Add**.
2. Choose the date, then optionally the time, marked exact or approximate. No time means date only.
3. Choose ended or still ongoing, and optionally when it ended.
4. Tap **Add episode**. The detail page opens for anything else.

Other episodes on the same day are listed for reference. They never block the entry.

## 7. Look back [HIS-1 to HIS-6]

1. History opens on the current month. Migraine days have a filled marker, other headache days an outlined one.
2. Small bars show the highest severity recorded for a day. Selecting a day lists its episodes and doses.
   **Medication** shows every dose, and a new one can be logged there.
3. **List** shows all episodes with filters and search. Active filters are visible, with **Clear**.

Empty days say "Nothing recorded".

## 8. Understand patterns [STA-1 to STA-8]

1. Insights opens on the last 3 months. The range can be changed to 1, 6 or 12 months, or to own dates.
2. Each figure shows its basis, for example "Average severity 6.2, from 6 of 9 episodes".
3. With too little data, the card says what is missing: "Needs 3 episodes with severity recorded".

## 9. Prepare for an appointment [REP-1 to REP-5]

1. Choose a range (default: last 3 months) and whether to include notes.
2. Preview the report.
3. **Save as PDF** opens the device's print dialog. **Export CSV** downloads episodes and doses as two files.

An empty range explains itself and disables export.

## 10. Leave [AUTH-2, 7, 8]

- **Sign out:** if changes have not synced, warn first and offer to wait. Then clear this device's copy. This also works offline.
- **Download my data:** one JSON file with every record.
- **Delete account:** needs a connection. Offer the download, explain that deletion is permanent, re-authenticate, then delete everything and return to the introduction page.

## Later flows

| Flow | Release |
|---|---|
| Triggers, location, aura and relief as extra sections in flow 4 | v1.1 |
| Daily check-in from a Home card; one screen, every question skippable | v1.2 |
| Effectiveness summary and period comparison | v1.3 |
