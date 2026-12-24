"use client";

import { cn } from "cn";

export type Segment<T extends string> = {
  value: T;
  label: React.ReactNode;
  /** A second, quieter line, such as an example. */
  example?: string;
  /** When the label is in another language than the page. */
  lang?: string;
};

/** One choice out of a few, all in view. Real radio buttons under the drawing. */
export function Segmented<T extends string>({
  name,
  options,
  value,
  onChange,
  labelledBy,
  className,
}: {
  name: string;
  options: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  labelledBy: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className={cn(
        "grid auto-cols-fr grid-flow-col gap-1 rounded-xl border border-border bg-sunk p-1",
        className,
      )}
    >
      {options.map((option) => (
        <label
          key={option.value}
          lang={option.lang}
          className="relative flex min-h-11 min-w-0 flex-col items-center justify-center rounded-lg border border-transparent px-3 py-1.5 text-center leading-snug transition-colors duration-150 hover:bg-surface/60 has-checked:border-primary-strong has-checked:bg-surface has-checked:font-semibold has-focus-visible:ring-[3px] has-focus-visible:ring-ring"
        >
          <input
            type="radio"
            name={name}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
          {option.example && (
            <span className="text-sm font-normal text-text-muted">{option.example}</span>
          )}
        </label>
      ))}
    </div>
  );
}
