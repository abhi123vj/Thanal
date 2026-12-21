import { Suspense } from "react";
import { TrackFromSearch } from "@/features/episodes/components/track-screen";

/**
 * One static page for every episode, `/track?id=…`, so the service worker can
 * keep it and Start works without a connection (F-13, D-60).
 */
export default function TrackPage() {
  return (
    <Suspense>
      <TrackFromSearch />
    </Suspense>
  );
}
