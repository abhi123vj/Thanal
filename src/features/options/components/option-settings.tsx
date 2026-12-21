"use client";

import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { updateProfile } from "@/features/account/data/profile";
import { useRecords } from "@/features/records/components/records-provider";
import { isProblem, type Problem, type Text } from "@/lib/i18n";
import { createOption, updateOption } from "../data/options";
import {
  BUILT_IN,
  builtInLabel,
  type CustomOption,
  customOptionFieldsSchema,
  type OptionKind,
} from "../domain/options";
import { findSameName, type NameMatch } from "./symptom-names";

const labelProblem = (label: string): Problem | null => {
  const message = customOptionFieldsSchema.shape.label.safeParse(label).error?.issues[0]?.message;
  if (message === undefined) return null;
  return isProblem(message) ? message : "enterAnotherName";
};

/** Words made when they are shown, so that they follow a change of language. */
type Words = (text: Text) => string;

/** Add, rename, archive and hide options of one kind (SYM-2, SYM-3, TRG-2). */
export function OptionSettings({ kind }: { kind: OptionKind }) {
  const text = useText();
  const { t } = text;
  const { userId, customOptions, profile } = useRecords();
  const [message, setMessage] = useState<Words | null>(null);
  const say = (words: Words) => setMessage(() => words);
  const builtIn = BUILT_IN[kind];
  const hiddenIds = profile?.hiddenOptionIds ?? [];
  const own = customOptions.filter((o) => o.kind === kind);
  const active = own.filter((o) => !o.archived);
  const archived = own.filter((o) => o.archived);

  const setShown = (id: string, shown: boolean) => {
    const others = hiddenIds.filter((hidden) => hidden !== id);
    updateProfile(userId, { hiddenOptionIds: shown ? others : [...others, id] });
    say((now) =>
      now.t(shown ? "options.shown" : "options.hidden", { name: builtInLabel(now, kind, id) }),
    );
  };
  const setArchived = (option: CustomOption, isArchived: boolean) => {
    updateOption(userId, option, { archived: isArchived });
    say((now) =>
      now.t(isArchived ? "options.isArchived" : "options.isRestored", { name: option.label }),
    );
  };

  return (
    <>
      <p role="status" className="mb-3 text-sm text-text-muted empty:hidden">
        {message?.(text)}
      </p>
      <div className="space-y-4">
        <Card aria-labelledby={`your-${kind}`}>
          <h2 id={`your-${kind}`} className="mb-2 text-lg font-semibold">
            {t("options.yours", { kind })}
          </h2>
          {kind === "check_in_factor" && (
            <p className="mb-2 text-sm text-text-muted">
              {t("options.scoreNote")}
            </p>
          )}
          <ul>
            {active.map((option) => (
              <OwnOption
                key={option.id}
                option={option}
                all={customOptions}
                kind={kind}
                onRename={(label) => {
                  updateOption(userId, option, { label });
                  say((now) => now.t("options.renamed", { name: label }));
                }}
                onArchive={() => setArchived(option, true)}
              />
            ))}
          </ul>
          <AddOption
            all={customOptions}
            kind={kind}
            hiddenIds={hiddenIds}
            onAdd={(label) => {
              createOption(userId, kind, label);
              say((now) => now.t("options.added", { name: label }));
            }}
            onReuse={(match) =>
              match.kind === "builtIn"
                ? setShown(match.id, true)
                : setArchived(match.option, false)
            }
          />
        </Card>

        {archived.length > 0 && (
          <Card aria-labelledby={`archived-${kind}`}>
            <h2 id={`archived-${kind}`} className="text-lg font-semibold">
              {t("common.archived")}
            </h2>
            <p className="mb-2 text-sm text-text-muted">
              {t("options.archivedNote")}
            </p>
            <ul>
              {archived.map((option) => (
                <li key={option.id} className="flex items-center justify-between gap-2 py-1">
                  <span className="min-w-0 break-words">{option.label}</span>
                  <Button
                    variant="outline"
                    aria-label={t("options.restoreNamed", { name: option.label })}
                    onClick={() => setArchived(option, false)}
                  >
                    {t("common.restore")}
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {builtIn.length > 0 && (
          <Card aria-labelledby={`built-in-${kind}`}>
            <h2 id={`built-in-${kind}`} className="text-lg font-semibold">
              {t("options.builtIn", { kind })}
            </h2>
            <p className="mb-2 text-sm text-text-muted">
              {t("options.builtInNote")}
            </p>
            <ul>
              {builtIn.map((id) => (
                <li key={id}>
                  <label className="flex min-h-11 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={!hiddenIds.includes(id)}
                      onChange={(event) => setShown(id, event.target.checked)}
                      className="size-5 shrink-0 accent-primary-strong"
                    />
                    {builtInLabel(text, kind, id)}
                  </label>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}

function AddOption({
  all,
  kind,
  hiddenIds,
  onAdd,
  onReuse,
}: {
  all: readonly CustomOption[];
  kind: OptionKind;
  hiddenIds: readonly string[];
  onAdd: (label: string) => void;
  onReuse: (match: NameMatch) => void;
}) {
  const text = useText();
  const { t } = text;
  const [label, setLabel] = useState("");
  const [error, setError] = useState<Words | null>(null);
  const fail = (words: Words) => setError(() => words);
  const [reusable, setReusable] = useState<NameMatch | null>(null);

  const edit = (next: string) => {
    setLabel(next);
    setError(null);
    setReusable(null);
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const invalid = labelProblem(label);
    const match = invalid ? null : findSameName(label, all, undefined, kind);
    if (invalid) return fail((now) => now.t(`problems.${invalid}`));
    if (!match) {
      onAdd(label.trim());
      return edit("");
    }
    if (match.kind === "builtIn" && hiddenIds.includes(match.id)) {
      fail((now) =>
        now.t("options.hiddenBuiltIn", { kind, name: builtInLabel(now, kind, match.id) }),
      );
      setReusable(match);
    } else if (match.kind === "custom" && match.option.archived) {
      fail((now) => now.t("options.isArchived", { name: match.option.label }));
      setReusable(match);
    } else {
      fail((now) => now.t("options.already", { kind }));
    }
  };

  return (
    <form noValidate onSubmit={submit} className="mt-2">
      <Field label={t("options.newOne", { kind })} error={error?.(text)}>
        {(props) => (
          <input
            {...props}
            autoComplete="off"
            value={label}
            onChange={(event) => edit(event.target.value)}
          />
        )}
      </Field>
      <div className="mt-3 flex flex-wrap gap-2">
        {reusable ? (
          <Button
            type="button"
            onClick={() => {
              onReuse(reusable);
              edit("");
            }}
          >
            {t(reusable.kind === "builtIn" ? "options.showAgain" : "options.restoreIt")}
          </Button>
        ) : (
          <Button type="submit">{t("options.addOne", { kind })}</Button>
        )}
      </div>
    </form>
  );
}

function OwnOption({
  option,
  all,
  kind,
  onRename,
  onArchive,
}: {
  option: CustomOption;
  all: readonly CustomOption[];
  kind: OptionKind;
  onRename: (label: string) => void;
  onArchive: () => void;
}) {
  const text = useText();
  const { t } = text;
  /** null while not renaming. */
  const [label, setLabel] = useState<string | null>(null);
  const [error, setError] = useState<Words | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (label === null) return;
    const invalid = labelProblem(label);
    if (invalid) return setError(() => (now: Text) => now.t(`problems.${invalid}`));
    const match = findSameName(label, all, option.id, kind);
    if (match) {
      const isArchived = match.kind === "custom" && match.option.archived;
      return setError(
        () => (now: Text) =>
          now.t(isArchived ? "options.archivedSameName" : "options.anotherSameName", { kind }),
      );
    }
    if (label.trim() !== option.label) onRename(label.trim());
    setLabel(null);
  };

  if (label !== null) {
    return (
      <li className="py-2">
        <form noValidate onSubmit={submit}>
          <Field
            label={t("options.newName", { name: option.label })}
            hint={t("options.newNameNote")}
            error={error?.(text)}
          >
            {(props) => (
              <input
                {...props}
                autoFocus
                autoComplete="off"
                value={label}
                onChange={(event) => {
                  setLabel(event.target.value);
                  setError(null);
                }}
              />
            )}
          </Field>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="submit">{t("common.save")}</Button>
            <Button type="button" variant="outline" onClick={() => setLabel(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-2 py-1">
      <span className="min-w-0 flex-1 basis-28 break-words">{option.label}</span>
      <span className="flex">
        <Button
          variant="ghost"
          className="px-3 text-primary-strong"
          aria-label={t("options.renameNamed", { name: option.label })}
          onClick={() => {
            setLabel(option.label);
            setError(null);
          }}
        >
          {t("options.rename")}
        </Button>
        <Button
          variant="ghost"
          className="px-3 text-primary-strong"
          aria-label={t("options.archiveNamed", { name: option.label })}
          onClick={onArchive}
        >
          {t("common.archive")}
        </Button>
      </span>
    </li>
  );
}

