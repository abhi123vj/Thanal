import { Page } from "@/components/page";
import { MedicationList } from "@/features/medications/components/medication-list";

export default function MedicationsPage() {
  return (
    <Page title="Medications" back={{ href: "/settings", label: "Settings" }}>
      <MedicationList />
    </Page>
  );
}
