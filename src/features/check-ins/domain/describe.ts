import { type CustomOption, optionLabel } from "../../options/domain/options";
import { type CheckInAnswers, CUSTOM_WORDS, FIELD_OF, SCALES, type ScaleQuestion } from "./check-in";

const SHORT: Record<ScaleQuestion, string> = {
  wellbeing: "Wellbeing",
  sleep_quality: "Sleep",
  stress: "Stress",
  hydration: "Drinking",
};

/** One line per answer, such as "Sleep: Okay". Unanswered questions are left out. */
export function describeCheckIn(c: CheckInAnswers, custom: readonly CustomOption[]): string[] {
  const yesNo = (value: boolean) => (value ? "yes" : "no");
  return [
    c.hadHeadache !== null && `Headache: ${yesNo(c.hadHeadache)}`,
    c.hadMigraine !== null && `Migraine: ${yesNo(c.hadMigraine)}`,
    ...(Object.keys(SHORT) as ScaleQuestion[]).map((q) => {
      const value = c[FIELD_OF[q]];
      return value !== null && `${SHORT[q]}: ${SCALES[q].words[value - 1]}`;
    }),
    ...Object.entries(c.customFactors).map(
      ([id, value]) =>
        `${optionLabel("check_in_factor", id, custom)}: ${CUSTOM_WORDS[value - 1] ?? value}`,
    ),
  ].filter((line): line is string => Boolean(line));
}
