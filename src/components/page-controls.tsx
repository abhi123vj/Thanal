"use client";

import { createContext, useContext } from "react";

const Controls = createContext<React.ReactNode>(null);

/**
 * Switches that every signed-in page shows in its heading. The layout gives
 * them, since shared code cannot reach into a feature (the theme switch).
 */
export function PageControlsProvider({
  controls,
  children,
}: {
  controls: React.ReactNode;
  children: React.ReactNode;
}) {
  return <Controls value={controls}>{children}</Controls>;
}

export function PageControls() {
  return useContext(Controls);
}
