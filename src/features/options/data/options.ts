import { commit } from "@/lib/firebase/records";
import {
  type CustomOption,
  type CustomOptionFields,
  customOptionFieldsSchema,
} from "../domain/symptoms";

const path = (userId: string, id: string) => `users/${userId}/customOptions/${id}`;

export function createSymptom(userId: string, label: string): string {
  const id = crypto.randomUUID();
  const data = customOptionFieldsSchema.parse({ kind: "symptom", label, archived: false });
  commit([{ kind: "create", path: path(userId, id), data }]);
  return id;
}

/** Renaming also changes past records. Archive, never delete. */
export function updateSymptom(
  userId: string,
  option: CustomOption,
  changes: Partial<Omit<CustomOptionFields, "kind">>,
): void {
  const data = customOptionFieldsSchema.omit({ kind: true }).partial().parse(changes);
  commit([{ kind: "update", path: path(userId, option.id), data }]);
}
