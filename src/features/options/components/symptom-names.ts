import { BUILT_IN, type CustomOption, type OptionKind } from "../domain/options";

const normalise = (label: string) =>
  label.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase();

export type NameMatch =
  | { kind: "builtIn"; id: string; label: string }
  | { kind: "custom"; option: CustomOption };

/** The option of this kind that already has this name, ignoring case and spacing. */
export function findSameName(
  label: string,
  custom: readonly CustomOption[],
  exceptId?: string,
  optionKind: OptionKind = "symptom",
): NameMatch | null {
  const name = normalise(label);
  const builtIn = BUILT_IN[optionKind].find((s) => normalise(s.label) === name);
  if (builtIn) return { kind: "builtIn", id: builtIn.id, label: builtIn.label };
  const same = custom.filter(
    (o) => o.kind === optionKind && o.id !== exceptId && normalise(o.label) === name,
  );
  // Two devices may each have added it. The one in use matters more.
  const option = same.find((o) => !o.archived) ?? same[0];
  return option ? { kind: "custom", option } : null;
}
