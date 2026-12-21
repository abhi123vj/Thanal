# Product Vision

## What Thanal is

Thanal (തണൽ, Malayalam for "shade") is a personal migraine tracker. It lets someone record an attack in seconds, add detail when they feel better, and look back on a history they can understand and share with a healthcare professional.

**Objective:** build the simplest, most usable migraine tracker that people can use consistently, even during a migraine.

**Principle that settles arguments:** tracking must never become another burden.

## The problem

During an attack, light hurts, concentration is poor and typing is hard. Trackers that open with a questionnaire get abandoned, or filled in days later from memory. The resulting records are too patchy to show patterns or inform a consultation.

## Who it is for

| Situation | What they need | What we must avoid |
|---|---|---|
| Occasional migraine | Capture an attack and easily find it months later | Daily nagging, empty dashboards |
| Frequent migraine | Fast repeat logging, monthly counts | Re-entering the same symptoms each time |
| Chronic migraine | Several episodes a day, long episodes, headache days separate from migraine days | Assuming attacks are rare or neatly bounded |
| Exploring triggers | Optional factors to note and compare | Implying that a trigger is proven |
| Preparing for a consultation | A short, factual report | Claims or interpretations from the app |

People vary, so the only thing an episode requires is a start.

## Product principles

1. **Log first, describe later.** One tap creates a valid record.
2. **Everything else is optional.** Blank means "not recorded", and is never treated as zero or "no".
3. **Nothing is lost.** Changes save as they are made, including offline.
4. **Honest numbers.** Every statistic shows how much data it rests on.
5. **Associations, not causes.** Trigger language is always tentative.
6. **Private by default.** Collect little, share nothing without consent, and make leaving easy.
7. **Calm.** Low glare, few words, no streaks, scores or guilt.

## What Thanal is not

It does not diagnose, predict attacks, recommend medication or doses, replace medical advice, or handle emergencies.

## How we will know it works

There is no analytics in v1.0 (D-10), so these are checked by hands-on testing and beta interviews.

| Goal | Target |
|---|---|
| Record an attack from an open, signed-in app | 1 tap; saved locally in under 1 second |
| Add severity and two symptoms | 15 seconds or less |
| Log without a connection | Works in an already open app and syncs later |
| Return use in a 5–10 person beta | At least 60% still logging their attacks after 8 weeks |
| Report usefulness | Beta users would hand it to their doctor unedited |

The beta targets are initial judgements, to be revised once there is real evidence.

## Direction

| Stage | Releases | Theme |
|---|---|---|
| 1 | v1.0 | Reliable personal tracker |
| 2 | v1.1–v1.3 | Richer detail, check-ins, deeper reports |
| 3 | v2.x | Weather, voice, wearables, pattern analysis |
| 4 | v3.x | Evaluate SaaS |

Later stages are hypotheses. Each one starts only when use of the previous stage supports it. See [FEATURE_ROADMAP.md](FEATURE_ROADMAP.md).
