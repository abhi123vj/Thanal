import { RequireSession } from "@/features/auth/components/session-gates";
import { RecordsProvider } from "@/features/records/components/records-provider";

export default function WelcomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireSession>
      <RecordsProvider>{children}</RecordsProvider>
    </RequireSession>
  );
}
