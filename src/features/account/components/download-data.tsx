"use client";

import { useState } from "react";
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
      <p className="text-text-muted">
        One file (JSON) with every record. It is not protected, so anyone who opens it can read it.
        Keep it somewhere safe.
      </p>
      {(!isComplete || hasUnsynced) && (
        <p className="mt-2">
          This device may not have your latest records, so the file may be incomplete.
        </p>
      )}
      <Button
        variant="outline"
        className="mt-3"
        disabled={state === "busy"}
        onClick={handleClick}
      >
        Download my data
      </Button>
      <p role="status" className="mt-2 empty:hidden">
        {state === "done" && "Downloaded."}
        {state === "partial" &&
          "Downloaded, but it may be incomplete. Connect to the internet and download it again."}
        {state === "failed" && "The download did not work. Your records are unchanged. Try again."}
      </p>
    </div>
  );
}
