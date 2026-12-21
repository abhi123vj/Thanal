"use client";

import { useState } from "react";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { updateProfile } from "@/features/account/data/profile";
import { useRecords } from "@/features/records/components/records-provider";
import { createSymptom, updateSymptom } from "../data/options";
import { BUILT_IN_SYMPTOMS, type CustomOption, customOptionFieldsSchema } from "../domain/symptoms";
import { findSameName, type NameMatch } from "./symptom-names";

const labelError = (label: string): string | null => {
  const result = customOptionFieldsSchema.shape.label.safeParse(label);
  return result.success ? null : (result.error.issues[0]?.message ?? "Enter another name.");
};

/** Add, rename, archive and hide symptoms (SYM-2, SYM-3). */
export function SymptomSettings() {
  const { userId, customOptions, profile } = useRecords();
  const [message, setMessage] = useState("");
  const hiddenIds = profile?.hiddenOptionIds ?? [];
  const active = customOptions.filter((o) => !o.archived);
  const archived = customOptions.filter((o) => o.archived);

  const setShown = (id: string, label: string, shown: boolean) => {
    const others = hiddenIds.filter((hidden) => hidden !== id);
    updateProfile(userId, { hiddenOptionIds: shown ? others : [...others, id] });
    setMessage(`${label} is ${shown ? "shown" : "hidden"}.`);
  };
  const setArchived = (option: CustomOption, isArchived: boolean) => {
    updateSymptom(userId, option, { archived: isArchived });
    setMessage(`${option.label} is ${isArchived ? "archived" : "restored"}.`);
  };

  return (
    <Page title="Symptoms" back={{ href: "/settings", label: "Settings" }}>
      <p role="status" className="mb-3 text-sm text-text-muted empty:hidden">
        {message}
      </p>
      <div className="space-y-4">
        <Card aria-labelledby="your-symptoms">
          <h2 id="your-symptoms" className="mb-2 text-lg font-semibold">
            Your symptoms
          </h2>
          <ul>
            {active.map((option) => (
              <OwnSymptom
                key={option.id}
                option={option}
                all={customOptions}
                onRename={(label) => {
                  updateSymptom(userId, option, { label });
                  setMessage(`Renamed to ${label}.`);
                }}
                onArchive={() => setArchived(option, true)}
              />
            ))}
          </ul>
          <AddSymptom
            all={customOptions}
            hiddenIds={hiddenIds}
            onAdd={(label) => {
              createSymptom(userId, label);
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
          <Card aria-labelledby="archived-symptoms">
            <h2 id="archived-symptoms" className="text-lg font-semibold">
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

        <Card aria-labelledby="built-in-symptoms">
          <h2 id="built-in-symptoms" className="text-lg font-semibold">
            Built-in symptoms
          </h2>
          <p className="mb-2 text-sm text-text-muted">
            Clear the ones you do not need. Past records still show them.
          </p>
          <ul>
            {BUILT_IN_SYMPTOMS.map(({ id, label }) => (
              <li key={id}>
                <label className="flex min-h-11 items-center gap-3">
                  <input
                    type="checkbox"
                    checked={!hiddenIds.includes(id)}
                    onChange={(event) => setShown(id, label, event.target.checked)}
                    className="size-5 shrink-0 accent-primary"
                  />
                  {label}
                </label>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Page>
  );
}

function AddSymptom({
  all,
  hiddenIds,
  onAdd,
  onReuse,
}: {
  all: readonly CustomOption[];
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
    const match = invalid ? null : findSameName(label, all);
    if (invalid) return setError(invalid);
    if (!match) {
      onAdd(label.trim());
      return edit("");
    }
    if (match.kind === "builtIn" && hiddenIds.includes(match.id)) {
      setError(`${match.label} is a built-in symptom that you have hidden.`);
      setReusable(match);
    } else if (match.kind === "custom" && match.option.archived) {
      setError(`${match.option.label} is archived.`);
      setReusable(match);
    } else {
      setError("This symptom is already in your list.");
    }
  };

  return (
    <form noValidate onSubmit={submit} className="mt-2">
      <Field label="New symptom" error={error}>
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
          <Button type="submit">Add symptom</Button>
        )}
      </div>
    </form>
  );
}

function OwnSymptom({
  option,
  all,
  onRename,
  onArchive,
}: {
  option: CustomOption;
  all: readonly CustomOption[];
  onRename: (label: string) => void;
  onArchive: () => void;
}) {
  /** null while not renaming. */
  const [label, setLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (label === null) return;
    const match = findSameName(label, all, option.id);
    const problem =
      labelError(label) ??
      (match &&
        (match.kind === "custom" && match.option.archived
          ? "An archived symptom has this name."
          : "Another symptom has this name."));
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
          className="px-3 text-primary"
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
          className="px-3 text-primary"
          aria-label={`Archive ${option.label}`}
          onClick={onArchive}
        >
          Archive
        </Button>
      </span>
    </li>
  );
}
