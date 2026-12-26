"use client";

import { useText } from "@/components/text-provider";
import { WARNING_LEADS, warningSignLabel } from "@/features/episodes/domain/details";
import type { WarningStats } from "../domain/stats";
import { TallyBars } from "./tally-bars";

export const hasWarningAnswers = ({ answers }: WarningStats) =>
  answers.yes + answers.no + answers.unsure > 0;

/**
 * Signs noticed before episodes (EP-15), the same on Insights and in the report.
 * It never says that a sign predicts an attack: days with a sign and no attack
 * are not recorded (D-71).
 */
export function WarningList({
  warnings: { answers, signs, leads },
  bars = true,
}: {
  warnings: WarningStats;
  bars?: boolean;
}) {
  const text = useText();
  const { t } = text;
  const timed = WARNING_LEADS.filter((lead) => leads[lead] > 0);
  return (
    <>
      <p>
        {t("insights.warnings.answers", {
          count: answers.yes + answers.no + answers.unsure,
          yes: answers.yes,
          no: answers.no,
          unsure: answers.unsure,
        })}
      </p>
      {signs.answered > 0 && (
        <>
          <p className="mt-2 text-sm text-text-muted">
            {t("insights.warnings.named", { count: signs.answered })}
          </p>
          <TallyBars tally={signs} label={(id) => warningSignLabel(text, id)} bars={bars} />
        </>
      )}
      {timed.length > 0 && (
        <p className="mt-3">
          {t("common.labelled", {
            label: t("insights.warnings.first"),
            value: timed
              .map((lead) =>
                t("insights.warnings.lead", {
                  when: t(`labels.warningLead.${lead}`),
                  count: leads[lead],
                }),
              )
              .join("; "),
          })}
        </p>
      )}
      <p className="mt-3 text-sm text-text-muted">{t("insights.warnings.note")}</p>
    </>
  );
}
