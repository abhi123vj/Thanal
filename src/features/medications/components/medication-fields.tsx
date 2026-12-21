"use client";

import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { findSameName } from "../domain/doses";
import { CATEGORIES, type Category, CATEGORY_LABELS, type Medication } from "../domain/medication";

/** Warns about a name already in use, but allows it. */
export function NameField({
  value,
  onChange,
  error,
  medications,
  exceptId,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  medications: readonly Medication[];
  exceptId?: string;
}) {
  const same = value.trim() ? findSameName(value, medications, exceptId) : undefined;
  return (
    <div>
      <Field label="Name" error={error}>
        {(props) => (
          <input
            {...props}
            type="text"
            autoComplete="off"
            maxLength={100}
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        )}
      </Field>
      <p role="status" className="mt-1 text-sm text-text-muted empty:hidden">
        {same &&
          `This name is already in your ${same.archived ? "archived medications" : "list"}. You can still save it.`}
      </p>
    </div>
  );
}

export function CategoryPicker({
  value,
  onChange,
}: {
  value: Category;
  onChange: (value: Category) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1 font-medium">Category</legend>
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <Chip key={c} pressed={value === c} onClick={() => onChange(c)}>
            {CATEGORY_LABELS[c]}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}
