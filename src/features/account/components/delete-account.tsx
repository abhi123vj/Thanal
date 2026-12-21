"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useSession } from "@/features/auth/components/session-provider";
import { confirmMessage, errorCode } from "@/features/auth/domain/sign-in-error";
import { useOnline } from "@/features/records/components/sync-status";
import { deleteAccount, isDeletionUnfinished } from "../data/removal";
import { DownloadData } from "./download-data";

export function DeleteAccount({ label = "Delete account" }: { label?: string }) {
  const session = useSession();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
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
    else setMessage("Enter your password.");
  }

  return (
    <div>
      {isDeletionUnfinished(session.id) && (
        <p role="alert" className="mb-3">
          Deleting your account did not finish, and some records may already be gone. Delete it
          again to finish.
        </p>
      )}
      <Button variant="outline" className="text-danger" onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (busy) return;
          setOpen(next);
          setMessage(null);
        }}
        title="Delete your account?"
        description={
          <p>
            This deletes every episode, medication, dose, symptom and note, your settings and your
            sign-in account, on all your devices. It cannot be undone.
          </p>
        }
      >
        <div className="space-y-6">
          <section>
            <h3 className="mb-1 font-medium">Keep a copy first</h3>
            <DownloadData />
          </section>
          <section className="space-y-3">
            <h3 className="font-medium">Confirm it is you</h3>
            {!online && <p role="status">This needs a connection. You are offline.</p>}
            {session.hasPassword && (
              <form noValidate method="post" onSubmit={handleSubmit} className="space-y-3">
                <input
                  hidden
                  readOnly
                  name="email"
                  autoComplete="username"
                  value={session.email ?? ""}
                />
                <Field label="Password">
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
                  Delete everything
                </Button>
              </form>
            )}
            {session.hasGoogle && (
              <Button
                variant="destructive"
                className="h-auto min-h-11 w-full whitespace-normal"
                disabled={busy || !online}
                onClick={() => run(null)}
              >
                Confirm with Google and delete everything
              </Button>
            )}
            <p role="alert" className="text-danger empty:hidden">
              {message}
            </p>
            <Button
              variant="outline"
              className="w-full"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Keep my account
            </Button>
          </section>
        </div>
      </Sheet>
    </div>
  );
}
