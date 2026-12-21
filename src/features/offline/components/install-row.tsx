"use client";

import { CircleCheck, Download } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Row } from "@/features/account/components/settings/parts";
import { getInstallState, install, type InstallState, watchInstall } from "../install";

/** Settings' way to add Thanal to the home screen or desktop as an app. */
export function InstallRow() {
  const { t } = useText();
  const state = useSyncExternalStore<InstallState | null>(watchInstall, getInstallState, () => null);
  const [busy, setBusy] = useState(false);
  if (!state) return null;
  return (
    <Row title={t("settings.install.title")} note={t(`settings.install.${state}Note`)}>
      {state === "installed" && (
        <span className="inline-flex items-center gap-1.5 text-sm text-text-muted">
          <CircleCheck aria-hidden className="size-4 shrink-0 text-primary-strong" />
          {t("settings.install.installed")}
        </span>
      )}
      {state === "ready" && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await install().finally(() => setBusy(false));
          }}
        >
          <Download aria-hidden />
          {t("settings.install.button")}
        </Button>
      )}
    </Row>
  );
}
