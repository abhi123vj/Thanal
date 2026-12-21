"use client";

import { useState } from "react";
import { ClockChoice } from "@/components/clock-choice";
import { LanguageChoice } from "@/components/language-switch";
import { useText } from "@/components/text-provider";
import { WeatherPill } from "@/features/weather/components/weather";
import { deviceTimeZone, localDateOf } from "@/lib/dates";
import type { Locale } from "@/lib/i18n";
import { FactRow, Group, Row } from "./parts";

/** "India Standard Time". Browsers' own IDs can be old, such as Asia/Calcutta. */
const zoneName = (locale: Locale, timeZone: string, at: Date) =>
  new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-GB", { timeZone, timeZoneName: "long" })
    .formatToParts(at)
    .find((part) => part.type === "timeZoneName")?.value ?? timeZone;

export function PreferencesSection() {
  const text = useText();
  const { t } = text;
  const [now] = useState(() => new Date());
  const zone = deviceTimeZone();
  return (
    <div className="space-y-9">
      <Group title={t("settings.preferences.reading")} kept="device">
        <Row title={t("language.label")} titleId="language-title" note={t("language.note")} below>
          <LanguageChoice labelledBy="language-title" />
        </Row>
        <Row title={t("clock.title")} titleId="clock-title" note={t("clock.note")} below>
          <ClockChoice labelledBy="clock-title" />
        </Row>
      </Group>
      {/* Not choices: said here because this is where people look for them. */}
      <Group title={t("settings.preferences.automatic")}>
        <FactRow
          title={t("settings.preferences.dates")}
          note={t("settings.preferences.datesNote")}
          value={text.date(localDateOf(now, zone))}
        />
        <FactRow
          title={t("settings.preferences.zone")}
          note={t("settings.preferences.zoneNote")}
          value={zoneName(text.locale, zone, now)}
        />
      </Group>
      <Group title={t("settings.preferences.weather")} kept="device">
        <Row title={t("settings.preferences.weatherTitle")} note={t("settings.preferences.weatherNote")} below>
          <div className="flex [&>button]:bg-sunk">
            <WeatherPill now={now} />
          </div>
        </Row>
      </Group>
    </div>
  );
}
