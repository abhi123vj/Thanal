import { AppNav } from "@/components/app-nav";
import { RequireSession } from "@/features/auth/components/session-gates";
import { RequireConsent } from "@/features/records/components/consent-gate";
import { RecordsProvider } from "@/features/records/components/records-provider";
import { SyncStatus } from "@/features/records/components/sync-status";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireSession>
      <RecordsProvider>
        <RequireConsent>
          <div className="pb-24 print:pb-0">
            <SyncStatus />
            {children}
          </div>
          <AppNav />
        </RequireConsent>
      </RecordsProvider>
    </RequireSession>
  );
}
