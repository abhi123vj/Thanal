"use client";

import Link from "next/link";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { describeStart } from "../domain/describe";
import type { Episode } from "../domain/episode";
import { episodeName } from "../domain/home";
import { trackHref } from "./track-href";

/** EP-9. An offer, not a reminder of something missing. */
export function AddDetailsCard({
  episode,
  onDismiss,
}: {
  episode: Episode;
  onDismiss: React.MouseEventHandler;
}) {
  const text = useText();
  const { t } = text;
  return (
    <Card aria-labelledby="add-details" className="bg-info">
      <h2 id="add-details" className="font-medium">
        {t("home.addDetailsTitle")}
      </h2>
      <p className="text-text-muted">
        {episodeName(text, episode.type)}, {describeStart(text, episode)}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link href={trackHref(episode.id)}>{t("home.addDetails")}</Link>
        </Button>
        <Button variant="ghost" onClick={onDismiss}>
          {t("home.dontAsk")}
        </Button>
      </div>
    </Card>
  );
}
