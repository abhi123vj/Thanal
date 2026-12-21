"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

/** Keeps a table, or more detail, one tap away. */
export function ShowTable({
  kind = "table",
  children,
}: {
  kind?: "table" | "detail";
  children: React.ReactNode;
}) {
  const { t } = useText();
  const [open, setOpen] = useState(false);
  const label =
    kind === "table"
      ? open ? t("insights.hideTable") : t("insights.showTable")
      : open ? t("insights.lessDetail") : t("insights.moreDetail");
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <Button variant="ghost" className="mt-2 -ml-4 text-primary-strong">
          {label}
          <ChevronDown
            aria-hidden
            className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}
