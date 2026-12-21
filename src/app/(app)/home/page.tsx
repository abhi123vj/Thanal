import { AccountPanel } from "@/features/auth/components/account-panel";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[40rem] p-4">
      <h1 className="text-2xl font-semibold">Thanal</h1>
      <AccountPanel />
    </main>
  );
}
