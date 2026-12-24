"use client";

import { useSyncExternalStore } from "react";
import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import { isMotionReduced, watchDisplay } from "@/lib/display";

/**
 * Only position and size move, never opacity, so text can be read at once.
 * Under prefers-reduced-motion, or when chosen in Settings, nothing moves (UI guidelines).
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const reduced = useSyncExternalStore(watchDisplay, isMotionReduced, () => false);
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion={reduced ? "always" : "user"} transition={{ duration: 0.15, ease: "easeOut" }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
