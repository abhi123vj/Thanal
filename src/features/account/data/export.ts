import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { COLLECTIONS } from "@/features/records/data/records";
import { getDb } from "@/lib/firebase/firestore";
import { getFailures, withFailures } from "@/lib/firebase/records";
import { type ExportFile, toPlain } from "../domain/export";

/**
 * Reads the stored fields directly, not through the schemas, so records this
 * version cannot understand are in the file too. Without a connection it uses
 * this device's copy.
 */
export async function exportData(userId: string, email: string | null): Promise<ExportFile> {
  const failures = getFailures();
  const root = `users/${userId}`;
  const [profile, ...lists] = await Promise.all([
    getDoc(doc(getDb(), root)),
    ...COLLECTIONS.map((name) => getDocs(collection(getDb(), root, name))),
  ]);
  const records = Object.fromEntries(
    COLLECTIONS.map((name, i) => {
      const stored = lists[i]!.docs.map((d) => ({
        id: d.id,
        data: d.data({ serverTimestamps: "estimate" }),
        pending: d.metadata.hasPendingWrites,
      }));
      return [
        name,
        withFailures(`${root}/${name}`, stored, failures).map(({ id, data }) => ({
          ...(toPlain(data) as object),
          id,
        })),
      ];
    }),
  );
  return {
    app: "Thanal",
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    complete:
      failures.length === 0 &&
      [profile, ...lists].every((s) => !s.metadata.fromCache && !s.metadata.hasPendingWrites),
    email,
    profile: toPlain(profile.data({ serverTimestamps: "estimate" }) ?? null),
    records,
  };
}
