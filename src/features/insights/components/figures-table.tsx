import { cn } from "cn";

/** A small table: names on the left, figures on the right. Also used in the report. */
export function FiguresTable({
  caption,
  visibleCaption = false,
  head,
  rows,
  textColumns = 1,
}: {
  caption: string;
  visibleCaption?: boolean;
  head: readonly string[];
  rows: readonly { key: string; cells: readonly React.ReactNode[] }[];
  /** How many columns, from the left, hold words. */
  textColumns?: number;
}) {
  const side = (i: number) =>
    cn("py-2 align-top", i < textColumns ? "pr-2 text-left" : "pl-2 text-right tabular-nums");
  return (
    <table className="w-full text-sm">
      <caption className={visibleCaption ? "pb-1 text-left font-medium" : "sr-only"}>
        {caption}
      </caption>
      <thead className="border-b border-control">
        <tr>
          {head.map((name, i) => (
            <th key={name} scope="col" className={cn(side(i), "align-bottom font-medium")}>
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ key, cells }) => (
          <tr key={key} className="border-b border-border">
            {cells.map((cell, i) =>
              i === 0 ? (
                <th key={i} scope="row" className={cn(side(i), "font-normal break-words")}>
                  {cell}
                </th>
              ) : (
                <td key={i} className={cn(side(i), "break-words")}>
                  {cell}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
