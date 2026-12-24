import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "inline-flex max-w-full shrink-0 items-center justify-center gap-2 rounded-xl text-center text-base leading-snug font-medium transition-colors duration-150 outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "border border-primary-strong/30 bg-primary text-primary-foreground hover:border-primary-strong/60",
        /** The public page only. In the app it would be too strong during an attack. */
        brand: "bg-brand text-on-brand hover:bg-brand/90",
        destructive:
          "bg-destructive text-on-danger hover:bg-destructive/90",
        outline:
          "border border-control bg-surface text-text hover:bg-accent hover:text-accent-foreground",
        secondary:
          "border border-headache/30 bg-secondary text-secondary-foreground hover:border-headache/60",
        ghost:
          "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary-strong underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-11 px-4 py-2",
        /** Quick-log targets are at least 48 px. */
        lg: "min-h-12 px-5 py-2",
        icon: "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
