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

Soft lavender and sage, with low saturation because bright colour can be uncomfortable. No gradients. Dark mode avoids pure black and pure white.

The pale colours are **fills under dark text only**. They are too light to be text, icons or outlines; the darker tokens do that.

| Token | Light | Dark | Use |
|---|---|---|---|
| `background` | `#F5F2FA` | `#1B1922` | Page |
| `surface` | `#FAF7F0` | `#25222D` | Cards, sheets |
| `text` | `#34313B` | `#E3DFEA` | Main text |
| `text-muted` | `#625B70` | `#B1AABF` | Secondary text, never on `primary` |
| `primary` | `#DCD3EF` | `#4A4164` | Main action, selected answers |
| `on-primary` | `#34313B` | `#E3DFEA` | Text on primary |
| `primary-strong` | `#5F5288` | `#C3B5E3` | Links, icons, focus ring, outline of a selected answer |
| `secondary` | `#DCE9E2` | `#2F3D36` | Second action, sage areas |
| `info` | `#DFEAF3` | `#2C3843` | Offline text, offers, questions in place |
| `control` | `#857C97` | `#837B94` | Input and button outlines |
| `border` | `#DED7E9` | `#3A3546` | Card edges and dividers, decoration only |
| `danger` | `#963F4A` | `#E3A3A9` | Destructive actions, errors |
| `migraine` | `#7259A8` | `#A08BD4` | Migraine data |
| `headache` | `#2E7553` | `#62A581` | Other headache data |
| `primary-soft` | `#EDE8F6` | `#322C40` | Behind icons, chosen places, the head map |
| `migraine-soft` | `#E9E3F5` | `#302A42` | Behind an ongoing migraine |

Calculated contrast on the page and on cards: text and data colours are at least 4.5:1, and `control` is at least 3:1. The two data colours were also checked as a pair for colour-blind users (D-49), and always differ in shape or pattern too. Recheck whenever a token changes.

Severity is not coloured red to green. That reads as judgement and fails for colour-blind users. Use the number and a word.

The theme follows the system by default, and the switch is reachable from Home, because light sensitivity can start at any time.

## Type and spacing

- The system font stack. It loads instantly and renders any script, including Malayalam.
- Body 16 px, minimum 14 px. Main action 20 px. Line height 1.5 for text.
- Spacing in steps of 4 px. Page margin 16 px. Cards 16 px padding (20 px from 640 px wide), 20 px radius, a thin border and a soft shadow.
- Content is at most 704 px wide. Home, an episode and Insights use up to 1088 px, in two columns from a 1024 px screen.
- Sizes in `rem`, so text enlargement works.

## Touch and motion

- Quick-log targets at least 48 × 48 px with 8 px between them; others at least 44 × 44 px.
- Main actions sit in the lower half of the screen.
- No action depends on a swipe, long press or hover.
- Animation uses `motion`, only for sheets and sections. Never for data, which must show even if an animation does not run.
- Content that appears moves up a little and is never faint, so it can be read at once.
- Transitions at most 150 ms, and none under `prefers-reduced-motion`. No flashing, confetti, sound or vibration.

## Key components

**Navigation:** along the bottom on a phone; at the side from 1024 px.

**Home**, in order:
1. Greeting and date.
2. Ongoing episode, if any, with **Update** and **It's over**. Otherwise "No episode in progress."
3. **Start migraine**, full width, at least 72 px high. Smaller, as **Start another**, during an episode.
4. **Log medication**.
5. One "Add details" prompt at most.
6. This month so far, and migraine days in the last six months. Plain HTML bars: the chart library stays off Home (NFR-3).
7. This month's calendar. A day opens in History.
8. The three most recent episodes, then a way to Insights.

A new user sees the start button and one sentence, not a page of zeros.

**Quick-log sheet**
- "Saved" status and start time at the top; **Done** fixed at the bottom.
- Severity: a slider, with two rows of five for 1–10 and "No pain" below it. Both set the same number. The slider saves when let go, its thumb is hollow while nothing is recorded, and a vertical swipe on it scrolls.
- Labels: 1–3 mild, 4–6 moderate, 7–10 severe. Tapping the selected number clears it.
- Symptoms are toggle chips with a check mark when selected. The order is fixed while the sheet is open, so targets never move.

**Components:** shadcn/ui Button, Tabs, Collapsible and Progress in `components/ui`, in our tokens.

**Episode detail:** collapsible sections in four groups, each showing its value when closed.

**Calendar:** filled dot for migraine, ring for other headache, plus the count if there are several. One to three small bars below show mild, moderate or severe pain. Each day has a full spoken label, such as "20 December, migraine, 2 episodes, highest severity 7".

**Head map:** one large head with a Front and Back switch, or both where the space is at least 512 px wide. Tapping anywhere in an area chooses it; each also has a named 44 px button. Chosen places are listed below and can be removed there. "Show as a list" is always offered.

**Icons:** small line icons on a soft tint beside section titles. Decoration only; the words carry the meaning.

**Statistic card:** plain name, value, basis. Example: "Average severity / 6.2 / from 6 of 9 episodes".

**Charts:** one question each. Pain and duration over time are one dot for each episode, not joined and not averaged. Label values directly or offer the figures as a table, start bars at zero, leave a gap for months without data, and provide the same data as a table.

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
