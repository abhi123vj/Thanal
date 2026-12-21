import { Card } from "@/components/ui/card";
import { WelcomeForm } from "@/features/account/components/welcome-form";

export default function Welcome() {
  return (
    <main className="mx-auto w-full max-w-[40rem] p-4">
      <h1 className="text-2xl font-semibold">Before you start</h1>
      <Card className="mt-4">
        <h2 className="font-semibold">What Thanal stores</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>What you record: episodes, symptoms, medication, notes and settings.</li>
          <li>
            Your email address, sign-in times and IP address, for signing in. If you use Google, also
            your Google name and photo, which Thanal does not use.
          </li>
        </ul>
        <h2 className="mt-4 font-semibold">Where</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>Your records are kept in Firestore, a Google database, in Mumbai, India.</li>
          <li>Your sign-in details are processed by Google in the United States.</li>
          <li>A copy of your records stays on this device until you sign out.</li>
        </ul>
        <p className="mt-4">
          You can download everything, or delete your account, at any time in Settings.
        </p>
      </Card>
      <p className="mt-4 font-semibold">
        Thanal is a diary. It does not give medical advice and does not replace a doctor.
      </p>
      <WelcomeForm />
    </main>
  );
}
