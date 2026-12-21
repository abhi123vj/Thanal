import { ResetForm } from "@/features/auth/components/email-forms";

export default function ResetPassword() {
  return (
    <main className="mx-auto w-full max-w-[40rem] p-4">
      <h1 className="text-2xl font-semibold">Reset your password</h1>
      <p className="mt-2 mb-6 text-text-muted">
        We will email you a link to choose a new one. This signs you out everywhere else.
      </p>
      <ResetForm />
    </main>
  );
}
