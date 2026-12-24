export type Cell = string | number | null;

/** A spreadsheet runs a cell that starts with one of these as a formula. */
const FORMULA = /^[=+\-@\t\r]/;

function encode(cell: Cell): string {
  const text = cell === null ? "" : String(cell);
  return `"${(FORMULA.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
}

/** UTF-8 text. The byte-order mark is what makes Excel read it as UTF-8. */
export const toCsv = (rows: readonly (readonly Cell[])[]) =>
  "\uFEFF" + rows.map((row) => `${row.map(encode).join(",")}\r\n`).join("");
