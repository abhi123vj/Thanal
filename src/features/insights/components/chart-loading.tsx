"use client";

import { useText } from "@/components/text-provider";

/** Stands in while the chart library loads. */
export function ChartLoading({ className = "text-text-muted" }: { className?: string }) {
  const { t } = useText();
  return <p className={className}>{t("insights.loadingChart")}</p>;
}
