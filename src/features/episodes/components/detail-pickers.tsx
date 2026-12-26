"use client";

import { useText } from "@/components/text-provider";
import { Chip } from "@/components/ui/chip";
import { OptionPicker } from "@/features/options/components/option-picker";
import { optionLabel } from "@/features/options/domain/options";
import { useRecords } from "@/features/records/components/records-provider";
import {
  AURA_ANSWERS, AURA_TYPES, auraTypeLabel, type Helped, HELPED, WARNING_LEADS, WARNING_SIGNS,
  warningSignLabel,
} from "../domain/details";
import type { Aura, Relief, Warning } from "../domain/episode";

/** Any number from a fixed list. */
export function ListPicker({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { id: string; label: string }[];
  value: readonly string[];
  onChange: (ids: string[]) => void;
}) {
  const { t } = useText();
  // Keys from a newer version stay visible, so they can still be removed.
  const extra = value.filter((id) => !options.some((o) => o.id === id));
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {[...options, ...extra.map((id) => ({ id, label: t("common.other") }))].map((o) => {
        const pressed = value.includes(o.id);
        return (
          <Chip
            key={o.id}
            pressed={pressed}
            onClick={() =>
              onChange(pressed ? value.filter((id) => id !== o.id) : [...value, o.id])
            }
          >
            {o.label}
          </Chip>
        );
      })}
    </div>
  );
}

/** EP-13. Tapping the selected answer clears it, back to "not recorded". */
export function AuraPicker({
  value,
  onChange,
}: {
  value: Aura;
  onChange: (value: Aura) => void;
}) {
  const text = useText();
  const { t } = text;
  return (
    <div className="space-y-4">
      <div role="group" aria-label={t("episode.aura")} className="flex flex-wrap gap-2">
        {AURA_ANSWERS.map((answer) => (
          <Chip
            key={answer}
            pressed={value?.present === answer}
            onClick={() =>
              onChange(
                value?.present === answer
                  ? null
                  : // Types only belong to an aura that happened.
                    { present: answer, typeIds: answer === "yes" ? (value?.typeIds ?? []) : [] },
              )
            }
          >
            {t(`labels.auraAnswer.${answer}`)}
          </Chip>
        ))}
      </div>
      {value?.present === "yes" && (
        <div>
          <p className="mb-2 font-medium">{t("episode.auraKindQuestion")}</p>
          <ListPicker
            label={t("episode.auraKind")}
            options={AURA_TYPES.map((id) => ({ id, label: auraTypeLabel(text, id) }))}
            value={value.typeIds}
            onChange={(typeIds) => onChange({ ...value, typeIds })}
          />
        </div>
      )}
    </div>
  );
}

/** EP-15. Tapping the selected answer clears it, back to "not recorded". */
export function WarningPicker({
  value,
  onChange,
}: {
  value: Warning;
  onChange: (value: Warning) => void;
}) {
  const text = useText();
  const { t } = text;
  return (
    <div className="space-y-4">
      <div role="group" aria-label={t("episode.warningQuestion")} className="flex flex-wrap gap-2">
        {AURA_ANSWERS.map((answer) => (
          <Chip
            key={answer}
            pressed={value?.present === answer}
            onClick={() =>
              onChange(
                value?.present === answer ? null : { present: answer, signIds: [], lead: null },
              )
            }
          >
            {t(`labels.warningAnswer.${answer}`)}
          </Chip>
        ))}
      </div>
      {value?.present === "yes" && (
        <>
          <div>
            <p className="mb-2 font-medium">{t("episode.warningKindQuestion")}</p>
            <ListPicker
              label={t("episode.warningKind")}
              options={WARNING_SIGNS.map((id) => ({ id, label: warningSignLabel(text, id) }))}
              value={value.signIds}
              onChange={(signIds) => onChange({ ...value, signIds })}
            />
          </div>
          <div>
            <p className="mb-2 font-medium">{t("episode.warningLeadQuestion")}</p>
            <div
              role="group"
              aria-label={t("episode.warningLeadQuestion")}
              className="flex flex-wrap gap-2"
            >
              {WARNING_LEADS.map((lead) => (
                <Chip
                  key={lead}
                  pressed={value.lead === lead}
                  onClick={() => onChange({ ...value, lead: value.lead === lead ? null : lead })}
                >
                  {t(`labels.warningLead.${lead}`)}
                </Chip>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** EP-14. Choose what was tried, then optionally whether each one helped. */
export function ReliefPicker({
  value,
  onChange,
}: {
  value: readonly Relief[];
  onChange: (value: Relief[]) => void;
}) {
  const text = useText();
  const { t } = text;
  const { customOptions } = useRecords();
  return (
    <div className="space-y-4">
      <OptionPicker
        kind="relief"
        value={value.map((r) => r.id)}
        onChange={(ids) =>
          onChange(ids.map((id) => value.find((r) => r.id === id) ?? { id, helped: null }))
        }
      />
      {value.length > 0 && (
        <ul className="space-y-3">
          {value.map((relief) => {
            const name = optionLabel(text, "relief", relief.id, customOptions);
            return (
              <li key={relief.id}>
                <p className="mb-1 font-medium break-words">
                  {t("episode.didNameHelp", { name: name.toLocaleLowerCase(text.locale) })}
                </p>
                <div
                  role="group"
                  aria-label={t("episode.didNameHelp", { name })}
                  className="flex flex-wrap gap-2"
                >
                  {HELPED.map((answer: Helped) => (
                    <Chip
                      key={answer}
                      pressed={relief.helped === answer}
                      onClick={() =>
                        onChange(
                          value.map((r) =>
                            r.id === relief.id
                              ? { ...r, helped: r.helped === answer ? null : answer }
                              : r,
                          ),
                        )
                      }
                    >
                      {t(`labels.helped.${answer}`)}
                    </Chip>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
