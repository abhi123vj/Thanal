import { cn } from "cn";
import { useId } from "react";

export const inputClass =
  "min-h-11 w-full rounded-xl border border-control bg-surface px-3 py-2 text-base text-text outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-danger";

/** A label, its control, and the message for it. Spread the props on the control. */
export function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  className?: string;
  children: (props: {
    id: string;
    className: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => React.ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      {children({
        id,
        className: inputClass,
        "aria-invalid": Boolean(error),
        "aria-describedby": note ? `${id}-note` : undefined,
      })}
      <p
        id={`${id}-note`}
        role={error ? "alert" : undefined}
        className={cn("mt-1 text-sm empty:hidden", error ? "text-danger" : "text-text-muted")}
      >
        {note}
      </p>
    </div>
  );
}
