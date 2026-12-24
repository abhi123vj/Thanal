"use client";

import { CircleCheck } from "lucide-react";
import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/auth/components/session-provider";
import { sendPasswordLink } from "@/features/auth/data/session";
import { InstallRow } from "@/features/offline/components/install-row";
import { useOnline } from "@/features/records/components/use-sync";
import { SignOut } from "../sign-out";
import { VerifyEmail } from "../verify-email";
import { Group, Row } from "./parts";

function Yes({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-text-muted">
      <CircleCheck aria-hidden className="size-4 shrink-0 text-primary-strong" />
      {children}
    </span>
  );
}

export function AccountSection() {
  const session = useSession();
  const { t } = useText();
  if (!session) return null;
  return (
    <div className="space-y-9">
      <Group title={t("settings.account.signIn")}>
        <Row
          title={t("auth.email")}
          note={
            <>
              <span className="wrap-anywhere">{session.email}</span>
              <VerifyEmail />
            </>
          }
        >
          {session.emailVerified && <Yes>{t("settings.account.confirmed")}</Yes>}
        </Row>
        {session.hasGoogle && (
          <Row title="Google" note={t("settings.account.googleNote")}>
            <Yes>{t("settings.account.connected")}</Yes>
          </Row>
        )}
        {session.hasPassword ? (
          <PasswordRow />
        ) : (
          <Row title={t("auth.password")} note={t("settings.account.noPassword")} />
        )}
      </Group>
      <Group title={t("settings.account.device")}>
        <InstallRow />
        <div className="py-4">
          <p className="mb-4 text-sm text-text-muted">{t("account.signOutNote")}</p>
          <SignOut />
        </div>
      </Group>
    </div>
  );
}

/** Firebase changes a password from its own page, which the email links to. */
function PasswordRow() {
  const { t } = useText();
  const online = useOnline();
  const [state, setState] = useState<"idle" | "busy" | "sent" | "failed">("idle");
  return (
    <Row
      title={t("auth.password")}
      note={
        <>
          <p>{t("settings.account.passwordNote")}</p>
          <p role="status" className="mt-1 text-text empty:hidden">
            {state === "sent"
              ? t("settings.account.passwordSent")
              : state === "failed"
                ? t("account.verify.failed")
                : null}
          </p>
        </>
      }
    >
      {state !== "sent" && (
        <Button
          variant="outline"
          disabled={state === "busy" || !online}
          onClick={async () => {
            setState("busy");
            await sendPasswordLink().then(
              () => setState("sent"),
              () => setState("failed"),
            );
          }}
        >
          {t("settings.account.changePassword")}
        </Button>
      )}
    </Row>
  );
}
