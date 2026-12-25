import { commit } from "@/lib/firebase/records";
import {
  type Dose,
  type DoseFields,
  doseFieldsSchema,
  type Medication,
  type MedicationFields,
  medicationFieldsSchema,
} from "../domain/medication";

const medication = (userId: string, id: string) => `users/${userId}/medications/${id}`;
const dose = (userId: string, id: string) => `users/${userId}/medicationLogs/${id}`;

/** All of these throw a ZodError if invalid, and never wait for the network. */
export function createMedication(userId: string, fields: MedicationFields): Medication {
  const id = crypto.randomUUID();
  const data = medicationFieldsSchema.parse(fields);
  commit([{ kind: "create", path: medication(userId, id), data }]);
  return { id, ...data };
}

/** Past doses change only through correctDoses(). Archive, never delete. */
export function updateMedication(
  userId: string,
  current: Medication,
  changes: Partial<MedicationFields>,
): void {
  // A partial schema fills in defaults, which must not overwrite stored values.
  const parsed = medicationFieldsSchema.partial().parse(changes);
  const data = Object.fromEntries(
    Object.keys(changes).map((key) => [key, parsed[key as keyof MedicationFields]]),
  );
  medicationFieldsSchema.parse({ ...current, ...data });
  commit([{ kind: "update", path: medication(userId, current.id), data }]);
}

export function createDose(userId: string, fields: DoseFields): string {
  const id = crypto.randomUUID();
  commit([{ kind: "create", path: dose(userId, id), data: doseFieldsSchema.parse(fields) }]);
  return id;
}

export function updateDose(userId: string, current: Dose, changes: Partial<DoseFields>): void {
  const merged: DoseFields = doseFieldsSchema.parse({ ...current, ...changes });
  const data = Object.fromEntries(
    Object.keys(changes).map((key) => [key, merged[key as keyof DoseFields]]),
  );
  commit([{ kind: "update", path: dose(userId, current.id), data }]);
}

/** Firestore takes at most 500 changes at once. */
const AT_ONCE = 400;

/** Puts right doses logged under a wrong name or category, when the person asks to (D-70). */
export function correctDoses(
  userId: string,
  doses: readonly Dose[],
  { name, category }: Pick<MedicationFields, "name" | "category">,
): void {
  const data = { medicationName: name, category };
  const writes = doses.map((d) => {
    doseFieldsSchema.parse({ ...d, ...data });
    return { kind: "update" as const, path: dose(userId, d.id), data };
  });
  for (let i = 0; i < writes.length; i += AT_ONCE) commit(writes.slice(i, i + AT_ONCE));
}

export function deleteDose(userId: string, id: string): void {
  commit([{ kind: "delete", path: dose(userId, id) }]);
}
