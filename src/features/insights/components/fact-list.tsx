import type { Fact } from "../domain/facts";

/** Figures side by side, without a box for each. What is missing is said in words. */
export function FactList({ facts }: { facts: readonly Fact[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
      {facts.map(({ name, value, basis }) => (
        <div key={name} className="min-w-0">
          <dt className="text-sm">{name}</dt>
          {value !== null && <dd className="text-xl font-semibold tabular-nums">{value}</dd>}
          {basis && <dd className="text-sm text-text-muted">{basis}</dd>}
        </div>
      ))}
    </dl>
  );
}
