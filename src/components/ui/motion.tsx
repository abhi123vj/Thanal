"use client";

import { domAnimation, LazyMotion, MotionConfig } from "motion/react";

/**
 * Only position and size move, never opacity, so text can be read at once.
 * Under prefers-reduced-motion nothing moves (UI guidelines).
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user" transition={{ duration: 0.15, ease: "easeOut" }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
