import { Suspense } from "react";
import { Settings } from "@/features/account/components/settings/settings";

/** One page for every section, `/settings?section=…`, so all open offline (D-67). */
export default function SettingsPage() {
  return (
    <Suspense>
      <Settings />
    </Suspense>
  );
}
