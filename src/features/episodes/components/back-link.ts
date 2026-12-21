import { useEffect, useState } from "react";

/**
 * Whether an episode was opened from History, so that its Back returns there.
 * In memory, like History's own state: a reload goes back to Home.
 */
let fromHistory = false;
export function setBackToHistory(): void {
  fromHistory = true;
}

export function useBackLink(): { href: string; label: "nav.history" | "nav.home" } {
  const [toHistory] = useState(() => fromHistory);
  useEffect(() => {
    fromHistory = false;
  }, []);
  return toHistory
    ? { href: "/history", label: "nav.history" }
    : { href: "/home", label: "nav.home" };
}
