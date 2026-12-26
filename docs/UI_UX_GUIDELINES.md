# UI and UX Guidelines

Design for someone in a dark room, one eye open, holding a phone in one hand.

## Rules for every screen

1. One obvious main action.
2. Short sentences and familiar words.
3. Tap before typing. Typing is never required to log an attack.
4. Optional fields need no label saying so; empty ones read "Not recorded".
5. Show whether everything has synced, in one quiet place, in words (D-64).
6. Never interrupt an attack with prompts, tips or requests.

## Colour

Warm paper, sage and clay (D-56), with low saturation because bright colour can be uncomfortable. No gradients. Dark mode avoids pure black and pure white.

The pale colours are **fills under dark text only**. They are too light to be text, icons or outlines; the darker tokens do that.

| Token | Light | Dark | Use |
|---|---|---|---|
| `background` | `#F4EFE6` | `#1A1A16` | Page |
| `surface` | `#FBF8F2` | `#23231E` | Cards, sheets |
| `sunk` | `#ECE5D8` | `#2A2924` | Recessed bands and panels, such as Home's "today" |
| `text` | `#26261F` | `#E8E3D6` | Main text |
| `text-muted` | `#5C584C` | `#B3AD9C` | Secondary text, never on `primary` |
| `primary` | `#D9E2CF` | `#3A4A3C` | Main action, selected answers |
| `on-primary` | `#26261F` | `#E8E3D6` | Text on primary |
| `primary-strong` | `#3F5E45` | `#A8C3A0` | Links, icons, focus ring, outline of a selected answer |
| `secondary` | `#E7DFCF` | `#353127` | Second action, sand areas |
| `info` | `#E3E7DA` | `#2C3229` | Offline text, offers, questions in place |
| `control` | `#857F70` | `#8A8577` | Input and button outlines |
| `border` | `#DED5C4` | `#36352D` | Card edges and dividers, decoration only |
| `danger` | `#963F4A` | `#E3A3A9` | Destructive actions, errors |
| `migraine` | `#A04E2E` | `#E0977A` | Migraine data (clay) |
| `headache` | `#2F6070` | `#7FB3C2` | Other headache data (slate-teal) |
| `primary-soft` | `#E6EADD` | `#2B3329` | Behind icons, chosen places, the head map |
| `migraine-soft` | `#F1DFD3` | `#3D2B22` | Behind an ongoing migraine |
| `brand` | `#2F4A37` | `#D9E4CF` | The logo, the main button of the public pages |
| `brand-deep` | `#2B3D30` | `#22301F` | A large dark band; dark in both themes |

Calculated contrast on the page and on cards: text and data colours are at least 4.5:1, and `control` is at least 3:1. The two data colours were also checked as a pair for colour-blind users (D-56), and always differ in shape or pattern too. Recheck whenever a token changes.

Severity is not coloured red to green. That reads as judgement and fails for colour-blind users. Use the number and a word.

The theme is light until the person chooses dark or "Same as this device" (D-72). The switch is reachable from Home, because light sensitivity can start at any time.

## Type and spacing

- Anek Malayalam, self-hosted (D-54): one design for English and Malayalam, so both scripts sit at the same weight and height. The system font is the fallback.
- Page titles in the display serif (Fraunces, or Noto Serif Malayalam), set light: 32 px (40 px from 1024 px).
- Scale: section 18 px semibold, card title 16 px semibold, body 16 px, notes 14 px and never smaller. Main action 20 px. Weights 400, 500 for buttons and labels, 600 for headings.
- Line height 1.5 for English text, 1.65 for Malayalam, whose letters reach further above and below the line. No letter-spacing on Malayalam: it pulls joined letters apart.
- Malayalam runs 30 to 60% longer than English. Buttons and headings wrap rather than cut words, and no control has a fixed width for its text.

## Language

- English and Malayalam. Every word on screen comes from `src/lib/i18n/messages`, never from a component. A message missing in Malayalam does not compile.
- The choice is in Settings, at the top of the side bar from 1024 px, on Home on a phone, and on every page before sign-in. Each language is named in itself: English, മലയാളം.
- Malayalam uses English, in English letters, for words people already say in English: migraine, episode, check-in, dose, trigger, Settings, sign in, save, sync, account, email, app. Malayalam endings attach with a hyphen: episodes-ൽ, Settings-ൽ. Spelled out in Malayalam letters these are longer and harder to read. Words with a natural Malayalam equivalent stay Malayalam: വേദന, ലക്ഷണങ്ങൾ, മരുന്ന്.
- Malayalam is set lighter and smaller than English (letters at 92%, headings semibold, a little word spacing), because at the same size and weight it reads as a dense block.
- What people type (notes, medication names, their own list items) stays as written.
- Until someone chooses, the browser's language decides. The choice is kept in a cookie for a year, renewed on every visit, so the server sends the right language before any script runs.
- Dates follow each language's custom, with the digits 0 to 9 in both.
- Spacing in steps of 4 px. Page margin 16 px. Cards 16 px padding (20 px from 640 px wide), 20 px radius, a thin border and a soft shadow.
- Content is at most 704 px wide. Home, an episode and Insights use up to 1088 px, in two columns from a 1024 px screen.
- Sizes in `rem`, so text enlargement works.

## The public page (D-55)

- The app's colours (above), with `brand` for the main button and `brand-deep` for the closing band.
- Headings in a display serif, set light (weight 380, Malayalam 500): Fraunces for English, Noto Serif Malayalam for Malayalam. Never bold. Body text stays Anek Malayalam.
- One primary action, "Start your diary", in the hero and at the close; "Get started" in the header from 400 px.
- Few cards: sections are separated by hairlines and bands of colour. Cards are kept for pieces of the app.
- Every example says it is one, and nothing tapped on the page is kept.
- Motion: sections rise 20 px into place once; hotspots breathe slowly. Position only, never opacity; nothing under reduced motion.

## Touch and motion

- Quick-log targets at least 48 × 48 px with 8 px between them; others at least 44 × 44 px.
- Main actions sit in the lower half of the screen.
- No action depends on a swipe, long press or hover.
- Animation uses `motion`, only for sheets and sections. Never for data, which must show even if an animation does not run.
- Content that appears moves up a little and is never faint, so it can be read at once.
- One exception: the sun or moon over an episode that has just ended rises once, over 1.4 s (D-63).
- Transitions at most 150 ms, and none under `prefers-reduced-motion` or **Reduce movement** in Settings. No flashing, confetti, sound or vibration.

## Key components

**Navigation:** along the bottom on a phone; at the side from 1024 px.

**Home**, in order:
1. Greeting by name and date, with the weather under it and the profile at the side (D-62).
2. Ongoing episode, if any, with **Update** and **It's over**. Otherwise "No episode in progress."
   After **It's over** the card turns quiet: "It has passed" beside a sun or moon over hills, then start, end and duration in one line. Its colours follow the hour it ended: amber, sage, rose or slate blue (D-63).
3. **Start migraine**, full width, at least 72 px high. Smaller, as **Start another**, during an episode.
4. **Log medication**.
5. One "Add details" prompt at most.
6. This month so far, and migraine days in the last six months. Plain HTML bars: the chart library stays off Home (NFR-3).
7. This month's calendar. A day opens in History.
8. The three most recent episodes, then a way to Insights.

A new user sees the start button and one sentence, not a page of zeros.

**Quick-log sheet**
- Start time at the top; **Done** fixed at the bottom.
- Severity: a slider, with two rows of five for 1–10 and "No pain" below it. Both set the same number. The slider saves when let go, its thumb is hollow while nothing is recorded, and a vertical swipe on it scrolls.
- Labels: 1–3 mild, 4–6 moderate, 7–10 severe. Tapping the selected number clears it.
- Symptoms are toggle chips with a check mark when selected. The order is fixed while the sheet is open, so targets never move.

**Settings** (D-67): sections with hairlines, not cards. `Group`, `Row`, `FactRow`, `SwitchRow` and `LinkRow` in `features/account/components/settings/parts.tsx`; `Segmented` for one of a few, `Switch` for on or off. Say where a choice is kept.

**Components:** shadcn/ui Button, Tabs, Collapsible and Progress in `components/ui`, in our tokens.

**Date and time pickers (D-66):** `DateField` and `TimeField`, never the browser's. Targets at least 44 px high (days are 40 px or wider at 320 px), 12 px corners inside a 24 px panel. Times follow the person's format (D-65).

**Episode detail:** collapsible sections in four groups, each showing its value when closed.

**Calendar:** keep each day plain (D-68). A filled dot for migraine, a ring for other headache, a half-filled dot for both, a soft background tint in three steps for the worst pain, and a small number only when there are several episodes. Today is a ring round the date; the selected day a strong border. No durations or bars in the cell. Each day has a full spoken label, such as "20 December, migraine, 2 episodes, highest severity 7". The legend has two rows: types, then "Worst pain" mild, moderate, severe.

**Head map:** a calm figure with short hair, closed eyes and shoulders, in sage and sand. Areas have no lines until marked. One large head with a Front and Back switch, or both where the space is at least 512 px wide. Tapping anywhere in an area chooses it; each also has a named 44 px button. Chosen places are listed below and can be removed there. "Show as a list" is always offered.

**Icons:** small line icons on a soft tint beside section titles. Decoration only; the words carry the meaning.

**Statistic card:** plain name, value, basis. Example: "Average severity / 6.2 / from 6 of 9 episodes".

**Charts:** one question each. Pain and duration over time are one dot for each episode, not joined and not averaged. Label values directly or offer the figures as a table, start bars at zero, leave a gap for months without data, and provide the same data as a table.

## States

| State | Pattern |
|---|---|
| Loading | Placeholder shapes without shimmer. The start button is usable as soon as sign-in is known |
| Empty | One sentence and one action |
| Sync | The indicator (D-64): "Synced", "Syncing…", "Waiting for connection", "Sync needs attention". No message for each save |
| Error | What happened, what was kept, what to do |
| Destructive | A dialog naming exactly what will be deleted |

## Voice

Calm, brief and factual. No exclamation marks, cheerfulness about attacks, streaks, scores or blame.

| Write | Avoid |
|---|---|
| "Started 14:32." | "Migraine successfully logged!" |
| "Add details when you feel up to it" | "Your entry is incomplete" |
| "It's over" | "Terminate episode" |
| "Nothing recorded in March" | "You missed March" |

See also the safety language in [PRIVACY_AND_SECURITY.md](PRIVACY_AND_SECURITY.md#safety-language).

## Accessibility checks

- [ ] Works by keyboard, with visible focus and focus kept inside open sheets
- [ ] Every control has a name; toggles announce their state
- [ ] Sync trouble and errors are announced politely; ordinary syncing is not
- [ ] No information is carried by colour alone
- [ ] Usable at 320 px width and at 200% zoom
- [ ] Checked with VoiceOver on iOS and TalkBack on Android
- [ ] Readable at minimum screen brightness in both themes
