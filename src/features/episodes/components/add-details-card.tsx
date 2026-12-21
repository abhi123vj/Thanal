import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { describeStart } from "../domain/describe";
import type { Episode } from "../domain/episode";
import { episodeName } from "../domain/home";

/** EP-9. An offer, not a reminder of something missing. */
export function AddDetailsCard({
  episode,
  onDismiss,
}: {
  episode: Episode;
  onDismiss: React.MouseEventHandler;
}) {
  return (
    <Card aria-labelledby="add-details" className="bg-info">
      <h2 id="add-details" className="font-medium">
        Add details when you feel up to it
      </h2>
      <p className="text-text-muted">
        {episodeName(episode.type)}, {describeStart(episode)}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link href={`/episodes/${episode.id}`}>Add details</Link>
        </Button>
        <Button variant="ghost" onClick={onDismiss}>
          Don&apos;t ask for this one
        </Button>
      </div>
    </Card>
  );
}
