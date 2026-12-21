"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { updateProfile } from "@/features/account/data/profile";
import { useRecords } from "@/features/records/components/records-provider";
import { createOption, updateOption } from "../data/options";
import {
  BUILT_IN,
  type CustomOption,
  customOptionFieldsSchema,
  KIND_WORDS,
  type OptionKind,
} from "../domain/options";
import { findSameName, type NameMatch } from "./symptom-names";

const labelError = (label: string): string | null => {
  const result = customOptionFieldsSchema.shape.label.safeParse(label);
  return result.success ? null : (result.error.issues[0]?.message ?? "Enter another name.");
};

/** Add, rename, archive and hide options of one kind (SYM-2, SYM-3, TRG-2). */
export function OptionSettings({ kind }: { kind: OptionKind }) {
  const { userId, customOptions, profile } = useRecords();
  const [message, setMessage] = useState("");
  const words = KIND_WORDS[kind];
  const builtIn = BUILT_IN[kind];
  const hiddenIds = profile?.hiddenOptionIds ?? [];
  const own = customOptions.filter((o) => o.kind === kind);
  const active = own.filter((o) => !o.archived);
  const archived = own.filter((o) => o.archived);

  const setShown = (id: string, label: string, shown: boolean) => {
    const others = hiddenIds.filter((hidden) => hidden !== id);
    updateProfile(userId, { hiddenOptionIds: shown ? others : [...others, id] });
    setMessage(`${label} is ${shown ? "shown" : "hidden"}.`);
  };
  const setArchived = (option: CustomOption, isArchived: boolean) => {
    updateOption(userId, option, { archived: isArchived });
    setMessage(`${option.label} is ${isArchived ? "archived" : "restored"}.`);
  };

  return (
    <>
      <p role="status" className="mb-3 text-sm text-text-muted empty:hidden">
        {message}
      </p>
      <div className="space-y-4">
        <Card aria-labelledby={`your-${kind}`}>
          <h2 id={`your-${kind}`} className="mb-2 text-lg font-semibold">
            {kind === "check_in_factor" ? "Your own questions" : `Your ${words.many}`}
          </h2>
          {kind === "check_in_factor" && (
            <p className="mb-2 text-sm text-text-muted">
              Each one is answered from 1, low, to 5, high.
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
                  setMessage(`Renamed to ${label}.`);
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
              setMessage(`${label} is added.`);
            }}
            onReuse={(match) =>
              match.kind === "builtIn"
                ? setShown(match.id, match.label, true)
                : setArchived(match.option, false)
            }
          />
        </Card>

        {archived.length > 0 && (
          <Card aria-labelledby={`archived-${kind}`}>
            <h2 id={`archived-${kind}`} className="text-lg font-semibold">
              Archived
            </h2>
            <p className="mb-2 text-sm text-text-muted">
              Not offered for new entries. Past records still show them.
            </p>
            <ul>
              {archived.map((option) => (
                <li key={option.id} className="flex items-center justify-between gap-2 py-1">
                  <span className="min-w-0 break-words">{option.label}</span>
                  <Button
                    variant="outline"
                    aria-label={`Restore ${option.label}`}
                    onClick={() => setArchived(option, false)}
                  >
                    Restore
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {builtIn.length > 0 && (
          <Card aria-labelledby={`built-in-${kind}`}>
            <h2 id={`built-in-${kind}`} className="text-lg font-semibold">
              Built-in {words.many}
            </h2>
            <p className="mb-2 text-sm text-text-muted">
              Clear the ones you do not need. Past records still show them.
            </p>
            <ul>
              {builtIn.map(({ id, label }) => (
                <li key={id}>
                  <label className="flex min-h-11 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={!hiddenIds.includes(id)}
                      onChange={(event) => setShown(id, label, event.target.checked)}
                      className="size-5 shrink-0 accent-primary-strong"
                    />
                    {label}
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
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [reusable, setReusable] = useState<NameMatch | null>(null);

  const edit = (next: string) => {
    setLabel(next);
    setError(null);
    setReusable(null);
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const invalid = labelError(label);
    const match = invalid ? null : findSameName(label, all, undefined, kind);
    if (invalid) return setError(invalid);
    if (!match) {
      onAdd(label.trim());
      return edit("");
    }
    if (match.kind === "builtIn" && hiddenIds.includes(match.id)) {
      setError(`${match.label} is a built-in ${KIND_WORDS[kind].one} that you have hidden.`);
      setReusable(match);
    } else if (match.kind === "custom" && match.option.archived) {
      setError(`${match.option.label} is archived.`);
      setReusable(match);
    } else {
      setError(`This ${KIND_WORDS[kind].one} is already in your list.`);
    }
  };

  return (
    <form noValidate onSubmit={submit} className="mt-2">
      <Field label={`New ${KIND_WORDS[kind].one}`} error={error}>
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
            {reusable.kind === "builtIn" ? "Show it again" : "Restore it"}
          </Button>
        ) : (
          <Button type="submit">Add {KIND_WORDS[kind].one}</Button>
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
  /** null while not renaming. */
  const [label, setLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (label === null) return;
    const match = findSameName(label, all, option.id, kind);
    const problem =
      labelError(label) ??
      (match &&
        (match.kind === "custom" && match.option.archived
          ? `An archived ${KIND_WORDS[kind].one} has this name.`
          : `Another ${KIND_WORDS[kind].one} has this name.`));
    if (problem) return setError(problem);
    if (label.trim() !== option.label) onRename(label.trim());
    setLabel(null);
  };

  if (label !== null) {
    return (
      <li className="py-2">
        <form noValidate onSubmit={submit}>
          <Field
            label={`New name for ${option.label}`}
            hint="Past records will show the new name too."
            error={error}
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
            <Button type="submit">Save</Button>
            <Button type="button" variant="outline" onClick={() => setLabel(null)}>
              Cancel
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
          aria-label={`Rename ${option.label}`}
          onClick={() => {
            setLabel(option.label);
            setError(null);
          }}
        >
          Rename
        </Button>
        <Button
          variant="ghost"
          className="px-3 text-primary-strong"
          aria-label={`Archive ${option.label}`}
          onClick={onArchive}
        >
          Archive
        </Button>
      </span>
    </li>
  );
}

export const OPTION_PAGE_TITLES: Partial<Record<OptionKind, string>> = {
  symptom: "Symptoms",
  trigger: "Possible triggers",
  relief: "Relief methods",
};
