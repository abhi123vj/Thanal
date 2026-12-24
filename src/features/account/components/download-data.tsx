"use client";

import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/auth/components/session-provider";
import { useRecords } from "@/features/records/components/records-provider";
import { deviceTimeZone, localDateOf } from "@/lib/dates";
import { exportData } from "../data/export";

function saveFile(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers start reading the file only after the click has returned.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function DownloadData() {
  const { userId, isComplete, hasUnsynced } = useRecords();
  const email = useSession()?.email ?? null;
  const { t } = useText();
  const [state, setState] = useState<"idle" | "busy" | "done" | "partial" | "failed">("idle");

  async function handleClick() {
    setState("busy");
    try {
      const data = await exportData(userId, email);
      const today = localDateOf(new Date(), deviceTimeZone());
      saveFile(`thanal-${today}.json`, JSON.stringify(data, null, 2));
      setState(data.complete ? "done" : "partial");
    } catch {
      setState("failed");
    }
  }

  return (
    <div>
      <p className="text-text-muted">{t("account.download.note")}</p>
      {(!isComplete || hasUnsynced) && (
        <p className="mt-2">{t("account.download.maybeIncomplete")}</p>
      )}
      <Button
        variant="outline"
        className="mt-3"
        disabled={state === "busy"}
        onClick={handleClick}
      >
        {t("account.download.button")}
      </Button>
      <p role="status" className="mt-2 empty:hidden">
        {(state === "done" || state === "partial" || state === "failed") &&
          t(`account.download.${state}`)}
      </p>
    </div>
  );
}
