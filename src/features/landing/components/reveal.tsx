"use client";

import { m } from "motion/react";

/**
 * Rises a little into place the first time it scrolls into view. Only the
 * position moves, never the opacity, so the words can be read at once; under
 * reduced motion nothing moves (MotionProvider).
 */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <m.div
      className={className}
      initial={{ y: 20 }}
      whileInView={{ y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay }}
    >
      {children}
    </m.div>
  );
}
