"use client";

import { cn } from "cn";
import { Switch as SwitchPrimitive } from "radix-ui";

/** On or off, at once. The knob's place says which, not only the colour. */
export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "group inline-flex h-11 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring disabled:cursor-default disabled:opacity-60",
        className,
      )}
      {...props}
    >
      {/* The visible track is smaller than the 44 px target around it. */}
      <span className="flex h-7 w-12 items-center rounded-full border border-control bg-sunk px-[3px] transition-colors duration-150 group-data-[state=checked]:border-primary-strong group-data-[state=checked]:bg-primary-strong">
        <SwitchPrimitive.Thumb className="size-5 rounded-full bg-control transition-transform duration-150 data-[state=checked]:translate-x-5 data-[state=checked]:bg-surface" />
      </span>
    </SwitchPrimitive.Root>
  );
}
