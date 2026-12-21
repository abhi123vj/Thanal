import { PublicHeader } from "@/components/public-header";
import { RequireSession } from "@/features/auth/components/session-gates";
import { RecordsProvider } from "@/features/records/components/records-provider";

export default function WelcomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireSession>
      <RecordsProvider>
        <PublicHeader />
        {children}
      </RecordsProvider>
    </RequireSession>
  );
}
