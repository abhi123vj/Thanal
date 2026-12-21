import { type Helped, HELPED_LABELS } from "@/features/episodes/domain/details";
import { type CustomOption, optionLabel } from "@/features/options/domain/options";
import { count } from "../domain/facts";
import type { ReliefStats } from "../domain/stats";

const ORDER: Helped[] = ["yes", "some", "no"];

/** By name, so the order says nothing about which one helped. */
export function ReliefList({
  relief,
  customOptions,
}: {
  relief: ReliefStats;
  customOptions: readonly CustomOption[];
}) {
  const items = relief.items
    .map((item) => ({ ...item, name: optionLabel("relief", item.id, customOptions) }))
    .toSorted((a, b) => a.name.localeCompare(b.name));
  return (
    <ul className="mt-2 grid gap-3">
      {items.map(({ id, name, count: uses, helped }) => (
        <li key={id}>
          <span className="block break-words">
            <span className="font-medium">{name}</span>: {count(uses, "episode")}
          </span>
          <span className="block text-sm">
            Did it help? {ORDER.map((h) => `${HELPED_LABELS[h]} ${helped[h]}`).join(", ")}, no
            answer {helped.notRecorded}
          </span>
        </li>
      ))}
    </ul>
  );
}
