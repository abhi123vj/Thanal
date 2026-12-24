"use client";

import { Activity, HeartHandshake, type LucideIcon, NotebookPen, Pill, Sparkles } from "lucide-react";
import { useText } from "@/components/text-provider";
import { BUILT_IN } from "@/features/options/domain/options";
import { useRecords } from "@/features/records/components/records-provider";
import { Group, LinkRow } from "./parts";

const LISTS = [
  { kind: "symptom", href: "/settings/symptoms", icon: Activity },
  { kind: "trigger", href: "/settings/triggers", icon: Sparkles },
  { kind: "relief", href: "/settings/relief", icon: HeartHandshake },
] as const satisfies readonly { kind: string; href: string; icon: LucideIcon }[];

export function DiarySection() {
  const { t } = useText();
  const { status, profile, customOptions, medications } = useRecords();
  const ready = status === "ready";
  const inList = (count: number) => (ready ? t("settings.diary.inList", { count }) : null);
  const hidden = profile?.hiddenOptionIds ?? [];
  return (
    <div className="space-y-9">
      <Group title={t("settings.diary.lists")} kept="account">
        {LISTS.map(({ kind, href, icon }) => (
          <LinkRow
            key={kind}
            href={href}
            icon={icon}
            title={t(`options.titles.${kind}`)}
            note={t(`settings.diary.${kind}`)}
            value={inList(
              BUILT_IN[kind].filter((id) => !hidden.includes(id)).length +
                customOptions.filter((o) => o.kind === kind && !o.archived).length,
            )}
          />
        ))}
        <LinkRow
          href="/settings/medications"
          icon={Pill}
          title={t("medication.title")}
          note={t("settings.diary.medication")}
          value={inList(medications.filter((m) => !m.archived).length)}
        />
      </Group>
      <Group title={t("settings.diary.daily")} kept="account">
        <LinkRow
          href="/settings/check-in"
          icon={NotebookPen}
          title={t("checkIn.title")}
          note={t("settings.diary.checkIn")}
          value={ready ? t(profile?.checkInEnabled ? "settings.on" : "settings.off") : null}
        />
        <p className="py-4 text-sm text-text-muted">{t("settings.diary.noNotifications")}</p>
      </Group>
    </div>
  );
}
