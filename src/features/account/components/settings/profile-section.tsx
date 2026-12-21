"use client";

import { Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useSession } from "@/features/auth/components/session-provider";
import { NAME_MAX_LENGTH, setDisplayName } from "@/features/auth/data/session";
import { deviceTimeZone, localDateOf } from "@/lib/dates";
import { Avatar } from "../avatar";
import { FactRow, Group, Row } from "./parts";

/**
 * A name typed but not saved. Kept while the app is open, so looking at another
 * section or page does not lose it. Closing the page asks first.
 */
let draft: { userId: string; name: string } | null = null;

/**
 * The name Home greets with (D-62). It belongs to the sign-in account, like the
 * email, so it is kept by Firebase Authentication and not in the records.
 */
export function ProfileSection() {
  const session = useSession();
  const text = useText();
  const { t } = text;
  const stored = session?.displayName ?? "";
  const [name, setName] = useState<string | null>(() =>
    draft && draft.userId === session?.id ? draft.name : null,
  );
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const editButton = useRef<HTMLButtonElement>(null);
  const changed = name !== null && name.trim() !== stored;

  useEffect(() => {
    if (!changed) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [changed]);

  if (!session) return null;
  // Someone without a name yet is shown the field at once.
  const editing = name !== null || !stored;

  const type = (next: string | null) => {
    setName(next);
    draft = next === null || next.trim() === stored ? null : { userId: session.id, name: next };
  };
  const stopEditing = () => {
    type(null);
    // The button appears with the next paint.
    requestAnimationFrame(() => editButton.current?.focus());
  };

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!changed || name === null) return;
    setStatus("saving");
    try {
      // Resolves only with the server's answer.
      await setDisplayName(name);
      setStatus("saved");
      stopEditing();
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div className="space-y-9">
      <div className="@container">
        <div className="flex flex-col gap-5 @md:flex-row @md:items-start @md:gap-6">
          <Avatar user={session} className="size-20 font-display text-[1.75rem]" />
          <div className="min-w-0 flex-1">
            {editing ? (
              <form onSubmit={save} noValidate>
                {session.email && (
                  <p className="mb-4 text-text-muted wrap-anywhere">{session.email}</p>
                )}
                <Field
                  label={t("profile.name")}
                  hint={t("profile.nameHint")}
                  error={status === "failed" ? t("profile.saveFailed") : null}
                >
                  {(props) => (
                    <input
                      {...props}
                      autoFocus={name !== null}
                      autoComplete="name"
                      maxLength={NAME_MAX_LENGTH}
                      readOnly={status === "saving"}
                      value={name ?? ""}
                      onChange={(event) => {
                        type(event.target.value);
                        setStatus("idle");
                      }}
                    />
                  )}
                </Field>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="submit" disabled={!changed || status === "saving"}>
                    {status === "saving" ? t("settings.profile.saving") : t("common.save")}
                  </Button>
                  {name !== null && (stored || changed) && (
                    <Button
                      variant="ghost"
                      disabled={status === "saving"}
                      onClick={() => {
                        setStatus("idle");
                        stopEditing();
                      }}
                    >
                      {t("common.cancel")}
                    </Button>
                  )}
                </div>
              </form>
            ) : (
              <>
                <p className="font-display text-2xl leading-tight wrap-anywhere">{stored}</p>
                {session.email && (
                  <p className="mt-1 text-text-muted wrap-anywhere">{session.email}</p>
                )}
                <Button
                  ref={editButton}
                  variant="outline"
                  className="mt-4"
                  onClick={() => {
                    setStatus("idle");
                    type(stored);
                  }}
                >
                  <Pencil aria-hidden />
                  {t("settings.profile.edit")}
                </Button>
              </>
            )}
            <p role="status" className="sr-only">
              {status === "saved" && t("profile.saved")}
            </p>
          </div>
        </div>
      </div>

      <Group title={t("settings.profile.about")}>
        {session.createdAt && (
          <FactRow
            title={t("settings.profile.since")}
            value={text.date(localDateOf(new Date(session.createdAt), deviceTimeZone()))}
          />
        )}
        <Row
          title={t("settings.profile.picture")}
          note={t(session.photoUrl ? "profile.photoNote" : "settings.profile.initials")}
        />
      </Group>
    </div>
  );
}
