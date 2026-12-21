import { cn } from "cn";
import { MALAYALAM, SYMBOL, SYMBOL_SMALL, WORDMARK } from "./paths.mjs";

const line = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** Decoration for screen readers: whoever shows it also gives the name in words. */
export function LogoSymbol({ small = false, className }: { small?: boolean; className?: string }) {
  const shape = small ? SYMBOL_SMALL : SYMBOL;
  return (
    <svg aria-hidden viewBox={`0 0 ${shape.size} ${shape.size}`} className={cn("text-brand", className)}>
      {shape.leaves.map((d) => (
        <path key={d} d={d} fill="var(--brand-leaf)" />
      ))}
      <g {...line} strokeWidth={shape.strokeWidth}>
        {shape.lines.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

export function LogoWordmark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox={`0 0 ${WORDMARK.width} ${WORDMARK.height}`} className={cn("text-brand", className)}>
      <g {...line} strokeWidth={WORDMARK.strokeWidth}>
        {WORDMARK.lines.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

/** തണൽ */
export function LogoMalayalam({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox={`0 0 ${MALAYALAM.width} ${MALAYALAM.height}`} className={cn("text-brand", className)}>
      <path transform={`translate(0 ${MALAYALAM.baseline})`} d={MALAYALAM.path} fill="currentColor" />
    </svg>
  );
}

/** The symbol beside the name, for headers. */
export function LogoLockup({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoSymbol className="size-9" />
      <LogoWordmark className="h-6 w-auto" />
    </span>
  );
}
