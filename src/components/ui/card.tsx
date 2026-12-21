import { cn } from "cn";

export function Card({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("rounded-xl bg-surface p-4", className)} {...props} />;
}
