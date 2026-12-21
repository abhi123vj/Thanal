import { AppNav } from "@/components/app-nav";
import { MotionProvider } from "@/components/ui/motion";
import { RequireSession } from "@/features/auth/components/session-gates";
import { RequireConsent } from "@/features/records/components/consent-gate";
import { RecordsProvider } from "@/features/records/components/records-provider";
import { SyncStatus } from "@/features/records/components/sync-status";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireSession shell>
      <RecordsProvider>
        <RequireConsent>
          <MotionProvider>
            <div className="pb-24 lg:pb-8 lg:pl-60 print:p-0">
              <SyncStatus />
              {children}
            </div>
            <AppNav />
          </MotionProvider>
        </RequireConsent>
      </RecordsProvider>
    </RequireSession>
  );
}
