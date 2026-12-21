import { RequireSession } from "@/features/auth/components/session-gates";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <RequireSession>{children}</RequireSession>;
}
