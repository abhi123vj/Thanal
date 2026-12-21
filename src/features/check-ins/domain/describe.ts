import type { Text } from "@/lib/i18n";
import { type CustomOption, optionLabel } from "../../options/domain/options";
import {
  type CheckInAnswers, FIELD_OF, isScaleValue, type ScaleQuestion, scaleWord,
} from "./check-in";

/** One line per answer, such as "Sleep: Okay". Unanswered questions are left out. */
export function describeCheckIn(
  text: Text,
  c: CheckInAnswers,
  custom: readonly CustomOption[],
): string[] {
  const { t } = text;
  const line = (label: string, question: ScaleQuestion | "custom", value: number) =>
    t("common.labelled", {
      label,
      value: isScaleValue(value) ? scaleWord(text, question, value) : value,
    });
  return [
    c.hadHeadache !== null && t(`checkIn.answered.headache${c.hadHeadache ? "Yes" : "No"}`),
    c.hadMigraine !== null && t(`checkIn.answered.migraine${c.hadMigraine ? "Yes" : "No"}`),
    ...(Object.keys(FIELD_OF) as ScaleQuestion[]).map((q) => {
      const value = c[FIELD_OF[q]];
      return value !== null && line(t(`checkIn.answered.${q}`), q, value);
    }),
    ...Object.entries(c.customFactors).map(([id, value]) =>
      line(optionLabel(text, "check_in_factor", id, custom), "custom", value),
    ),
  ].filter((line): line is string => Boolean(line));
}
