"use client";

import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useSession } from "@/features/auth/components/session-provider";
import {
  type AuthProblem,
  confirmMessage,
  errorCode,
} from "@/features/auth/domain/sign-in-error";
import { useOnline } from "@/features/records/components/sync-status";
import { deleteAccount, isDeletionUnfinished } from "../data/removal";
import { DownloadData } from "./download-data";

export function DeleteAccount({ label }: { label?: string }) {
  const session = useSession();
  const { t } = useText();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<AuthProblem | null>(null);
  if (!session) return null;

  async function run(password: string | null) {
    setBusy(true);
    setMessage(null);
    try {
      // From here on, AccountGuard shows the progress in place of this page.
      await deleteAccount(password);
    } catch (error) {
      setMessage(confirmMessage(errorCode(error)));
      setBusy(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    if (password) void run(password);
    else setMessage("enterPassword");
  }

  return (
    <div>
      {isDeletionUnfinished(session.id) && (
        <p role="alert" className="mb-3">
          {t("account.delete.unfinished")}
        </p>
      )}
      <Button variant="outline" className="text-danger" onClick={() => setOpen(true)}>
        {label ?? t("account.delete.button")}
      </Button>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (busy) return;
          setOpen(next);
          setMessage(null);
        }}
        title={t("account.delete.title")}
        description={<p>{t("account.delete.description")}</p>}
      >
        <div className="space-y-6">
          <section>
            <h3 className="mb-1 font-medium">{t("account.delete.copyFirst")}</h3>
            <DownloadData />
          </section>
          <section className="space-y-3">
            <h3 className="font-medium">{t("account.delete.confirmIdentity")}</h3>
            {!online && <p role="status">{t("account.delete.offline")}</p>}
            {session.hasPassword && (
              <form noValidate method="post" onSubmit={handleSubmit} className="space-y-3">
                <input
                  hidden
                  readOnly
                  name="email"
                  autoComplete="username"
                  value={session.email ?? ""}
                />
                <Field label={t("auth.password")}>
                  {(props) => (
                    <input
                      {...props}
                      name="password"
                      type="password"
                      autoComplete="current-password"
                    />
                  )}
                </Field>
                <Button
                  type="submit"
                  variant="destructive"
                  className="w-full"
                  disabled={busy || !online}
                >
                  {t("account.delete.everything")}
                </Button>
              </form>
            )}
            {session.hasGoogle && (
              <Button
                variant="destructive"
                className="w-full"
                disabled={busy || !online}
                onClick={() => run(null)}
              >
                {t("account.delete.withGoogle")}
              </Button>
            )}
            <p role="alert" className="text-danger empty:hidden">
              {message && t(`auth.problems.${message}`)}
            </p>
            <Button
              variant="outline"
              className="w-full"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              {t("account.delete.keep")}
            </Button>
          </section>
        </div>
      </Sheet>
    </div>
  );
}
