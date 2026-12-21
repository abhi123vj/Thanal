import { AppNav } from "@/components/app-nav";
import { LanguageSwitch } from "@/components/language-switch";
import { PageControlsProvider } from "@/components/page-controls";
import { MotionProvider } from "@/components/ui/motion";
import { ThemeSwitch } from "@/features/account/components/theme-switch";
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
            <PageControlsProvider
              controls={
                <>
                  <LanguageSwitch compact />
                  <ThemeSwitch />
                </>
              }
            >
              <div className="pb-24 lg:pb-8 lg:pl-60 print:p-0">
                <SyncStatus />
                {children}
              </div>
              <AppNav />
            </PageControlsProvider>
          </MotionProvider>
        </RequireConsent>
      </RecordsProvider>
    </RequireSession>
  );
}
