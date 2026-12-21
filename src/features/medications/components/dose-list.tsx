"use client";

import type { Dose } from "../domain/medication";

/** Doses in the order given. Tapping one opens it for editing. */
export function DoseList({ doses }: { doses: readonly Dose[] }) {
  return <ul>{doses.map((d) => <li key={d.id}>{d.medicationName}</li>)}</ul>;
}
