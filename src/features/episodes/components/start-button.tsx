"use client";

import { Button } from "@/components/ui/button";

/** The main action of the app. Smaller while an episode is ongoing. */
export function StartButton({
  another,
  ...props
}: { another: boolean } & Pick<React.ComponentProps<"button">, "onClick" | "ref">) {
  return (
    <Button
      {...props}
      variant={another ? "outline" : "default"}
      size="lg"
      className={another ? "w-full" : "h-auto min-h-20 w-full rounded-xl text-xl"}
    >
      {another ? "Start another" : "Start migraine"}
    </Button>
  );
}
