import { cn } from "cn";

export function Card({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("rounded-2xl bg-surface p-4 shadow-soft sm:p-5 print:shadow-none", className)} {...props} />;
}
