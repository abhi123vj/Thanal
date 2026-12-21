"use client";

import { Plus } from "lucide-react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";

/**
 * The main action of the app. Smaller while an episode is ongoing. It must stay
 * above where the sheet's severity numbers appear: a quick tap on one would
 * otherwise be taken for the second half of a double tap, and ignored.
 */
export function StartButton({
  another,
  ...props
}: { another: boolean } & Pick<React.ComponentProps<"button">, "onClick" | "ref">) {
  const { t } = useText();
  return (
    <Button
      {...props}
      variant={another ? "outline" : "default"}
      size="lg"
      className={another ? "w-full" : "h-auto min-h-20 w-full gap-3 rounded-3xl text-xl shadow-soft"}
    >
      {!another && (
        <span
          aria-hidden
          className="flex size-10 items-center justify-center rounded-full bg-on-primary/15"
        >
          <Plus className="size-6" />
        </span>
      )}
      {another ? t("home.startAnother") : t("home.start")}
    </Button>
  );
}
