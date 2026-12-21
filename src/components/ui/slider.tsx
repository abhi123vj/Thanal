"use client";

import { Slider as SliderPrimitive } from "radix-ui";
import { cn } from "cn";

/**
 * One value. `empty` means nothing is chosen yet: the thumb is hollow and the
 * track has no fill, so it cannot be mistaken for the lowest value.
 */
function Slider({
  className,
  empty = false,
  "aria-label": label,
  "aria-valuetext": valueText,
  style,
  ...props
}: React.ComponentProps<typeof SliderPrimitive.Root> & { empty?: boolean }) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn("relative flex h-12 w-full items-center select-none", className)}
      // A vertical swipe that starts here scrolls the page. Radix sets "none"
      // as an inline style, which a class cannot override.
      style={{ touchAction: "pan-y", ...style }}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-3 grow overflow-hidden rounded-full border border-control bg-primary-soft">
        {!empty && <SliderPrimitive.Range className="absolute h-full bg-primary-strong/60" />}
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        aria-label={label}
        aria-valuetext={valueText}
        className={cn(
          "block size-8 cursor-grab rounded-full border-2 border-primary-strong outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
          empty ? "border-dashed bg-surface" : "bg-primary",
        )}
      />
    </SliderPrimitive.Root>
  );
}

export { Slider };
