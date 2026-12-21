# UI and UX Guidelines

Design for someone in a dark room, one eye open, holding a phone in one hand.

## Rules for every screen

1. One obvious main action.
2. Short sentences and familiar words.
3. Tap before typing. Typing is never required to log an attack.
4. Optional fields need no label saying so; empty ones read "Not recorded".
5. Show that something was saved, in words.
6. Never interrupt an attack with prompts, tips or requests.

## Colour

A muted, shaded green, with low saturation because bright colour can be uncomfortable. Dark mode avoids pure black and pure white.

| Token | Light | Dark | Use |
|---|---|---|---|
| `background` | `#F6F7F4` | `#121816` | Page |
| `surface` | `#FFFFFF` | `#1B2321` | Cards, sheets |
| `text` | `#1F2A28` | `#D6DDD9` | Main text |
| `text-muted` | `#55635F` | `#9AA8A3` | Secondary text |
| `primary` | `#2F6B5E` | `#7FB8A8` | Main action, links |
| `on-primary` | `#FFFFFF` | `#0F1A17` | Text on primary |
| `control` | `#7A8883` | `#6B7B75` | Input and button outlines |
| `danger` | `#A13D3D` | `#E09A94` | Destructive actions, errors |
| `migraine` | `#6B4E8E` | `#B9A0DB` | Migraine data |
| `headache` | `#8F5D18` | `#D0A566` | Other headache data |
| `primary-soft` | `#E4EEE9` | `#22332E` | Behind icons, chosen places, the head map |
| `migraine-soft` | `#ECE6F3` | `#2C2638` | Behind an ongoing migraine |

Calculated contrast on both backgrounds: text and data colours are at least 4.5:1, and `control` is at least 3:1. Recheck whenever a token changes.

Severity is not coloured red to green. That reads as judgement and fails for colour-blind users. Use the number and a word.

The theme follows the system by default, and the switch is reachable from Home, because light sensitivity can start at any time.

## Type and spacing

- The system font stack. It loads instantly and renders any script, including Malayalam.
- Body 16 px, minimum 14 px. Main action 20 px. Line height 1.5 for text.
- Spacing in steps of 4 px. Page margin 16 px. Cards 16 px padding (20 px from 640 px wide), 16 px radius and a soft shadow.
- Content is at most 640 px wide; Insights may use 960 px.
- Sizes in `rem`, so text enlargement works.

## Touch and motion

- Quick-log targets at least 48 × 48 px with 8 px between them; others at least 44 × 44 px.
- Main actions sit in the lower half of the screen.
- No action depends on a swipe, long press or hover.
- Content that appears moves up a little and is never faint, so it can be read at once.
- Transitions at most 150 ms, and none under `prefers-reduced-motion`. No flashing, confetti, sound or vibration.

## Key components

**Home**, in order:
1. Ongoing episode, if any, with **Update** and **It's over**.
2. **Start migraine**, full width, at least 72 px high. Smaller, as **Start another**, during an episode.
3. **Log medication**.
4. One "Add details" prompt at most.
5. This month so far: migraine days, headache days (including migraine), episodes.
6. The three most recent episodes.

A new user sees the start button and one sentence, not a page of zeros.

**Quick-log sheet**
- "Saved" status and start time at the top; **Done** fixed at the bottom.
- Severity: two rows of five for 1–10, plus "No pain". Labels: 1–3 mild, 4–6 moderate, 7–10 severe. Tapping the selected number clears it.
- Symptoms are toggle chips with a check mark when selected. The order is fixed while the sheet is open, so targets never move.

**Components:** shadcn/ui Button, Tabs, Collapsible and Progress in `components/ui`, in our tokens.

**Episode detail:** collapsible sections in four groups, each showing its value when closed.

**Calendar:** filled dot for migraine, ring for other headache, plus the count if there are several. One to three small bars below show mild, moderate or severe pain. Each day has a full spoken label, such as "20 December, migraine, 2 episodes, highest severity 7".

**Head map:** one large head on a phone with a Front and Back switch, both from 640 px. Tapping anywhere in an area chooses it; each also has a named 44 px button. Chosen places are listed below and can be removed there. "Show as a list" is always offered.

**Icons:** small line icons on a soft tint beside section titles. Decoration only; the words carry the meaning.

**Statistic card:** plain name, value, basis. Example: "Average severity / 6.2 / from 6 of 9 episodes".

**Charts:** one question each. Label values directly, start bars at zero, leave a gap for months without data, and provide the same data as a table.

## States

| State | Pattern |
|---|---|
| Loading | Placeholder shapes without shimmer. The start button is usable as soon as sign-in is known |
| Empty | One sentence and one action |
| Offline | Small text: "Offline. Entries are saved on this device." |
| Error | What happened, what was kept, what to do |
| Destructive | A dialog naming exactly what will be deleted |

## Voice

Calm, brief and factual. No exclamation marks, cheerfulness about attacks, streaks, scores or blame.

| Write | Avoid |
|---|---|
| "Started 14:32. Saved." | "Migraine successfully logged!" |
| "Add details when you feel up to it" | "Your entry is incomplete" |
| "It's over" | "Terminate episode" |
| "Nothing recorded in March" | "You missed March" |

See also the safety language in [PRIVACY_AND_SECURITY.md](PRIVACY_AND_SECURITY.md#safety-language).

## Accessibility checks

- [ ] Works by keyboard, with visible focus and focus kept inside open sheets
- [ ] Every control has a name; toggles announce their state
- [ ] "Saved" and errors are announced politely
- [ ] No information is carried by colour alone
- [ ] Usable at 320 px width and at 200% zoom
- [ ] Checked with VoiceOver on iOS and TalkBack on Android
- [ ] Readable at minimum screen brightness in both themes
