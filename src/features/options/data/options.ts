import { commit } from "@/lib/firebase/records";
import {
  type CustomOption,
  type CustomOptionFields,
  customOptionFieldsSchema,
  type OptionKind,
} from "../domain/options";

const path = (userId: string, id: string) => `users/${userId}/customOptions/${id}`;

export function createOption(userId: string, kind: OptionKind, label: string): string {
  const id = crypto.randomUUID();
  const data = customOptionFieldsSchema.parse({ kind, label, archived: false });
  commit([{ kind: "create", path: path(userId, id), data }]);
  return id;
}

/** Renaming also changes past records. Archive, never delete. */
export function updateOption(
  userId: string,
  option: CustomOption,
  changes: Partial<Omit<CustomOptionFields, "kind">>,
): void {
  const data = customOptionFieldsSchema.omit({ kind: true }).partial().parse(changes);
  commit([{ kind: "update", path: path(userId, option.id), data }]);
}

export const createSymptom = (userId: string, label: string) =>
  createOption(userId, "symptom", label);
export const updateSymptom = updateOption;
