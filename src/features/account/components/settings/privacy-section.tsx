"use client";

import { CloudSun, Database, FileText, KeyRound, type LucideIcon, Smartphone } from "lucide-react";
import { useText } from "@/components/text-provider";
import { useRecords } from "@/features/records/components/records-provider";
import { deviceTimeZone, localDateOf } from "@/lib/dates";
import type { MessageKey } from "@/lib/i18n";
import { DeleteAccount } from "../delete-account";
import { DownloadData } from "../download-data";
import { FactRow, Group, LinkRow } from "./parts";

/** Must match docs/PRIVACY_AND_SECURITY.md, "What we store". */
const KEPT: { icon: LucideIcon; title: MessageKey; texts: MessageKey[] }[] = [
  {
    icon: Database,
    title: "settings.privacy.records",
    texts: ["welcome.storesRecords", "welcome.whereRecords"],
  },
  {
    icon: KeyRound,
    title: "settings.privacy.signIn",
    texts: ["settings.privacy.signInText", "welcome.whereAccount"],
  },
  { icon: Smartphone, title: "settings.privacy.device", texts: ["welcome.whereDevice"] },
  { icon: CloudSun, title: "settings.privacy.weather", texts: ["settings.privacy.weatherText"] },
];

export function PrivacySection() {
  const text = useText();
  const { t } = text;
  const { profile } = useRecords();
  return (
    <div className="space-y-9">
      <Group title={t("settings.privacy.kept")}>
        {KEPT.map(({ icon: Icon, title, texts }) => (
          <div key={title} className="flex gap-4 py-4">
            <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-strong" />
            <div className="min-w-0">
              <p className="font-medium">{t(title)}</p>
              <p className="mt-0.5 text-sm text-text-muted">{texts.map((key) => t(key)).join(" ")}</p>
            </div>
          </div>
        ))}
      </Group>

      <Group title={t("settings.privacy.copy")}>
        <div className="py-4">
          <DownloadData />
        </div>
        <LinkRow
          href="/reports"
          icon={FileText}
          title={t("reports.link")}
          note={t("settings.privacy.reports")}
        />
      </Group>

      {profile && (
        <Group title={t("settings.privacy.consent")}>
          <FactRow
            title={t("settings.privacy.agreed")}
            note={t("settings.privacy.withdraw")}
            value={text.date(localDateOf(profile.consentedAt, deviceTimeZone()))}
          />
        </Group>
      )}

      <section
        aria-labelledby="delete-title"
        className="rounded-card border border-danger/40 p-4 sm:p-5"
      >
        <h3 id="delete-title" className="font-semibold">
          {t("settings.privacy.deleteTitle")}
        </h3>
        <p className="mt-1 mb-4 text-sm text-text-muted">{t("account.deleteNote")}</p>
        <DeleteAccount />
      </section>
    </div>
  );
}
