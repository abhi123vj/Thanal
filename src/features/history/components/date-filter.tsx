"use client";

import { useState } from "react";
import { useText } from "@/components/text-provider";
import { DateField } from "@/components/ui/date-field";
import { Field } from "@/components/ui/field";
import { RECENT, type Recent, recentRange } from "@/features/insights/domain/ranges";
import type { LocalDate } from "@/lib/dates";
import { useToday } from "./use-today";

type Dates = { from: LocalDate | null; to: LocalDate | null };

/** All dates, a recent stretch, or two dates of the person's own. Either may be left open. */
export function DateFilter({
  from,
  to,
  onChange,
}: Dates & { onChange: (dates: Dates) => void }) {
  const { t } = useText();
  const today = useToday();
  const [own, setOwn] = useState(false);
  const recent = RECENT.find((option) => {
    const range = recentRange(option, today);
    return range.from === from && range.to === to;
  });
  const chosen = own ? "own" : (recent ?? (from || to ? "own" : "all"));
  return (
    <>
      <Field label={t("history.dates.label")}>
        {(props) => (
          <select
            {...props}
            value={chosen}
            onChange={(e) => {
              const value = e.target.value as Recent | "own" | "all";
              setOwn(value === "own");
              if (value === "own") return;
              onChange(value === "all" ? { from: null, to: null } : recentRange(value, today));
            }}
          >
            <option value="all">{t("history.dates.all")}</option>
            {RECENT.map((option) => (
              <option key={option} value={option}>
                {t(`history.dates.last${option}`)}
              </option>
            ))}
            <option value="own">{t("history.dates.own")}</option>
          </select>
        )}
      </Field>
      {chosen === "own" && (
        <>
          <Field label={t("history.from")}>
            {(props) => (
              <DateField
                {...props}
                clearable
                max={today}
                value={from ?? ""}
                onChange={(value) => onChange({ from: value || null, to })}
              />
            )}
          </Field>
          <Field
            label={t("history.to")}
            error={from && to && to < from ? t("history.toBeforeFrom") : null}
          >
            {(props) => (
              <DateField
                {...props}
                clearable
                max={today}
                value={to ?? ""}
                onChange={(value) => onChange({ from, to: value || null })}
              />
            )}
          </Field>
        </>
      )}
    </>
  );
}
