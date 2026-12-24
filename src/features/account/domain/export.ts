export type ExportFile = {
  app: "Thanal";
  formatVersion: 1;
  exportedAt: string;
  /** False when some changes were not yet on the server, or not on this device. */
  complete: boolean;
  email: string | null;
  profile: unknown;
  records: Record<string, unknown[]>;
};

/** Dates become ISO strings. Everything else, known or not, is kept as it is. */
export function toPlain(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(toPlain);
  if (value === null || typeof value !== "object") return value;
  if (value instanceof Date) return value.toISOString();
  // Firestore's own date type, recognised by shape to keep the SDK out of here.
  if ("toDate" in value && typeof value.toDate === "function") return toPlain(value.toDate());
  if (Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, toPlain(v)]));
}
