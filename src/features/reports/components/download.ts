import type { DateRange } from "@/features/insights/domain/ranges";
import { type Cell, toCsv } from "../domain/csv";

export const fileName = (what: string, { from, to }: DateRange) => `thanal-${what}-${from}-to-${to}`;

/** The file is made on the device and is not sent anywhere. */
export function downloadCsv(name: string, rows: Cell[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.csv`;
  link.click();
  // Some browsers read the file only after the click has returned.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** The page title becomes the suggested name of the PDF. */
export function printReport(name: string) {
  const title = document.title;
  window.addEventListener("afterprint", () => (document.title = title), { once: true });
  document.title = name;
  window.print();
}
