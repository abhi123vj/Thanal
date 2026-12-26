import { describe, expect, it } from "vitest";
import {
  endedAt, endedOn, type Episode, episodeFieldsSchema, type EpisodeUpdate, MAX_UPDATES, newEpisode,
} from "./episode";
import {
  emptyUpdate, hasEntriesAfterEnd, isAfterEnd, lastPain, painBefore, previousChoices, putUpdate,
  removeUpdate, timelineOf, untimedOf, withTrueWorst,
} from "./updates";

const zone = "Asia/Kolkata";
const start = new Date("2026-12-20T10:00:00Z");
const minutes = (n: number) => new Date(start.getTime() + n * 60_000);
const episode = (changes: Partial<Episode> = {}): Episode => ({
  id: "e1",
  ...newEpisode(start, zone),
  ...changes,
});
const pain = (id: string, value: number | null, at = minutes(10)) => ({
  ...emptyUpdate(id, at),
  pain: value,
});

describe("putUpdate", () => {
  it("adds updates in time order and raises the peak", () => {
    let e = episode();
    e = { ...e, ...putUpdate(e, pain("b", 7, minutes(30))) };
    e = { ...e, ...putUpdate(e, pain("a", 4, minutes(10))) };
    expect(e.updates.map((u) => u.id)).toEqual(["a", "b"]);
    expect(e.painPeak).toBe(7);
  });

  it("never lowers a worst pain entered by hand", () => {
    const e = episode({ painPeak: 9 });
    expect(putUpdate(e, pain("a", 3)).painPeak).toBe(9);
  });

  it("follows a correction of the update that set the peak", () => {
    let e = episode();
    e = { ...e, ...putUpdate(e, pain("a", 4)) };
    e = { ...e, ...putUpdate(e, pain("b", 8, minutes(20))) };
    expect(putUpdate(e, pain("b", 6, minutes(20))).painPeak).toBe(6);
    expect(putUpdate(e, pain("b", 2, minutes(20))).painPeak).toBe(4);
  });

  it("leaves earlier updates as they were", () => {
    let e = episode();
    e = { ...e, ...putUpdate(e, pain("a", 4)) };
    const first = e.updates[0];
    e = { ...e, ...putUpdate(e, pain("b", 8, minutes(20))) };
    expect(e.updates[0]).toBe(first);
  });

  it("adds what an update noted to the episode, without duplicates", () => {
    const e = episode({ symptomIds: ["nausea"], painLocationIds: ["temple_left"] });
    const changes = putUpdate(e, {
      ...emptyUpdate("a", minutes(5)),
      symptomIds: ["nausea", "light_sensitivity"],
      painLocationIds: ["eye_left"],
    });
    expect(changes.symptomIds).toEqual(["nausea", "light_sensitivity"]);
    expect(changes.painLocationIds).toEqual(["temple_left", "eye_left"]);
  });

  it("drops an update left with nothing in it", () => {
    let e = episode();
    e = { ...e, ...putUpdate(e, pain("a", 5)) };
    const changes = putUpdate(e, pain("a", null));
    expect(changes.updates).toEqual([]);
    expect(changes.painPeak).toBeNull();
  });

  it("refuses more than the limit", () => {
    const full = Array.from({ length: MAX_UPDATES }, (_, i) => pain(`u${i}`, 1));
    expect(() => putUpdate(episode({ updates: full }), pain("new", 2))).toThrow();
  });

  it("saves something the rules and the schema accept", () => {
    const e = episode();
    const saved = { ...e, ...putUpdate(e, { ...pain("a", 5), note: "Dark room" }) };
    expect(episodeFieldsSchema.safeParse(saved).success).toBe(true);
  });
});

describe("removeUpdate", () => {
  it("brings the peak down to the highest update left", () => {
    let e = episode();
    e = { ...e, ...putUpdate(e, pain("a", 4)) };
    e = { ...e, ...putUpdate(e, pain("b", 8, minutes(20))) };
    expect(removeUpdate(e, "b").painPeak).toBe(4);
    expect(removeUpdate(e, "a").painPeak).toBe(8);
  });
  it("keeps a peak that another update also holds", () => {
    let e = episode();
    e = { ...e, ...putUpdate(e, pain("a", 8)) };
    e = { ...e, ...putUpdate(e, pain("b", 8, minutes(20))) };
    expect(removeUpdate(e, "b").painPeak).toBe(8);
  });
});

describe("removing what an update added", () => {
  it("takes its own symptoms and places with it, and nothing else", () => {
    let e = episode({ symptomIds: ["nausea"] });
    e = { ...e, ...putUpdate(e, { ...emptyUpdate("a", minutes(5)), symptomIds: ["vomiting", "dizziness"], painLocationIds: ["eye_left"] }) };
    e = { ...e, ...putUpdate(e, { ...emptyUpdate("b", minutes(9)), symptomIds: ["dizziness"] }) };
    expect(removeUpdate(e, "a")).toMatchObject({ symptomIds: ["nausea", "dizziness"], painLocationIds: [] });
  });
});

describe("the worst pain", () => {
  it("is never below a pain that was noted", () => {
    const updates = [pain("a", 9), pain("b", 3, minutes(20))];
    expect(withTrueWorst(episode({ painPeak: 4, updates })).painPeak).toBe(9);
    expect(withTrueWorst(episode({ painPeak: null, updates })).painPeak).toBe(9);
    expect(withTrueWorst(episode({ painPeak: 10, updates })).painPeak).toBe(10);
    // Nothing noted: not recorded stays not recorded.
    expect(withTrueWorst(episode()).painPeak).toBeNull();
  });
});

describe("after the end", () => {
  const ended = episode({ ...endedAt(minutes(60), zone) });
  it("allows the minute that a typed end leaves out", () => {
    expect(isAfterEnd(new Date(minutes(60).getTime() + 59_000), ended)).toBe(false);
    expect(isAfterEnd(minutes(61), ended)).toBe(true);
    expect(isAfterEnd(minutes(61), episode())).toBe(false);
  });
  it("compares days when only the day is known", () => {
    const day = episode({ ...endedOn("2026-12-20", null, zone) });
    expect(isAfterEnd(minutes(300), day)).toBe(false);
    expect(isAfterEnd(minutes(24 * 60), day)).toBe(true);
    expect(isAfterEnd(minutes(90), ended, true)).toBe(false);
  });
  it("does not count a preventive, which is not taken for the attack", () => {
    const dose = { takenAt: minutes(120), takenPrecision: "exact", category: "acute" };
    expect(hasEntriesAfterEnd(ended, [dose])).toBe(true);
    expect(hasEntriesAfterEnd(ended, [{ ...dose, category: "preventive" }])).toBe(false);
    expect(hasEntriesAfterEnd({ ...ended, updates: [pain("a", 2, minutes(90))] }, [])).toBe(true);
  });
});

describe("lastPain", () => {
  it("is the most recent update with a pain", () => {
    const e = episode({
      updates: [pain("a", 4, minutes(5)), pain("b", 6, minutes(15)), pain("c", null, minutes(25))],
    });
    expect(lastPain(e)?.id).toBe("b");
    expect(lastPain(episode())).toBeNull();
  });
});

describe("previousChoices", () => {
  it("offers the latest earlier episode's choices, not later ones", () => {
    const current = episode();
    const older = episode({
      id: "old", startAt: minutes(-3000), symptomIds: ["nausea"], painLocationIds: ["eye_left"],
    });
    const oldest = episode({ id: "oldest", startAt: minutes(-6000), symptomIds: ["dizziness"] });
    const later = episode({ id: "later", startAt: minutes(60), symptomIds: ["fatigue"] });
    expect(previousChoices([later, current, older, oldest], current)).toEqual({
      painLocationIds: ["eye_left"],
      symptomIds: ["nausea"],
    });
    expect(previousChoices([current], current)).toEqual({ painLocationIds: [], symptomIds: [] });
  });
});

describe("timelineOf", () => {
  it("puts the start, updates, doses and end in time order", () => {
    const e = episode({
      ...endedAt(minutes(120), zone),
      updates: [pain("u2", 3, minutes(90)), pain("u1", 7, minutes(10))],
    });
    const doses = [
      { id: "d1", takenAt: minutes(15), takenPrecision: "exact" },
      { id: "d2", takenAt: minutes(15), takenPrecision: "dateOnly" },
    ];
    expect(timelineOf(e, doses).map((x) => x.id)).toEqual(["start", "u1", "d1", "u2", "end"]);
  });
});

describe("reading an episode back", () => {
  const at = (minute: number) => new Date(Date.UTC(2026, 11, 20, 8, minute));
  const noted = (id: string, minute: number, more: Partial<EpisodeUpdate>): EpisodeUpdate => ({
    ...emptyUpdate(id, at(minute)), ...more,
  });
  const updates = [
    noted("c", 40, { pain: 3 }),
    noted("a", 0, { pain: 7, symptomIds: ["nausea"] }),
    noted("b", 20, { note: "Lay down" }),
  ];
  it("compares pain with the last time it was noted", () => {
    expect(painBefore(updates, "c")).toBe(7);
    expect(painBefore(updates, "a")).toBeNull();
    expect(painBefore(updates, "missing")).toBeNull();
  });
  it("sets apart what has no time, and only that", () => {
    const base = newEpisode(at(0), "Asia/Kolkata");
    expect(untimedOf({ ...base, updates, painPeak: 7, symptomIds: ["nausea"] }, [])).toEqual({
      start: false, end: null, painPeak: null, symptomIds: [], painLocationIds: [], doseIds: [],
    });
    expect(
      untimedOf(
        {
          ...base, updates, status: "ended", startPrecision: "dateOnly", painPeak: 9,
          symptomIds: ["nausea", "light"], painLocationIds: ["neck"],
        },
        [{ id: "d1", takenPrecision: "dateOnly" }, { id: "d2", takenPrecision: "exact" }],
      ),
    ).toEqual({
      start: true, end: "unknown", painPeak: 9, symptomIds: ["light"], painLocationIds: ["neck"], doseIds: ["d1"],
    });
  });
});
