import { WelcomeForm } from "@/features/account/components/welcome-form";

export default function Welcome() {
  return (
    <main className="mx-auto w-full max-w-[40rem] p-4">
      <h1 className="text-2xl font-semibold">Before you start</h1>
      <WelcomeForm />
    </main>
  );
}
