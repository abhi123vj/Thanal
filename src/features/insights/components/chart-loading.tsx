"use client";

import { cn } from "cn";
import { Skeleton } from "@/components/ui/skeleton";
import { useText } from "@/components/text-provider";

/** Stands in while the chart library loads. */
export function ChartLoading({ className }: { className?: string }) {
  const { t } = useText();
  return (
    <div role="status" className={cn("h-48", className)}>
      <span className="sr-only">{t("insights.loadingChart")}</span>
      <Skeleton className="size-full rounded-xl" />
    </div>
  );
}
