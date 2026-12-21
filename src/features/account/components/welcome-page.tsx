"use client";

import { useText } from "@/components/text-provider";
import { Card } from "@/components/ui/card";
import { WelcomeForm } from "./welcome-form";

export function WelcomePage() {
  const { t } = useText();
  return (
    <main className="mx-auto w-full max-w-[40rem] p-4">
      <h1 className="text-2xl font-semibold">{t("welcome.title")}</h1>
      <Card className="mt-4">
        <h2 className="font-semibold">{t("welcome.stores")}</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>{t("welcome.storesRecords")}</li>
          <li>{t("welcome.storesAccount")}</li>
        </ul>
        <h2 className="mt-4 font-semibold">{t("welcome.where")}</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>{t("welcome.whereRecords")}</li>
          <li>{t("welcome.whereAccount")}</li>
          <li>{t("welcome.whereDevice")}</li>
        </ul>
        <p className="mt-4">{t("welcome.control")}</p>
      </Card>
      <p className="mt-4 font-semibold">{t("welcome.diary")}</p>
      <WelcomeForm />
    </main>
  );
}
