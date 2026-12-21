"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { EpisodeRow } from "@/features/episodes/components/episode-row";
import { EPISODE_TYPES, type EpisodeType, TYPE_LABELS } from "@/features/episodes/domain/episode";
import { useRecords } from "@/features/records/components/records-provider";
import {
  describeFilters,
  filterEpisodes,
  type Filters,
  NO_FILTERS,
  searchIndex,
  SEVERITY_LABELS,
  type SeverityFilter,
} from "../domain/filter";
import { type HistoryState, STEP } from "./history-state";
import { ShowMore } from "./show-more";
import { useToday } from "./use-today";

export function ListView({
  state: { filters, episodesShown },
  update,
}: {
  state: HistoryState;
  update: (change: Partial<HistoryState>) => void;
}) {
  const { episodes, doses, customOptions, isComplete } = useRecords();
  const [open, setOpen] = useState(false);
  const today = useToday();
  const list = useRef<HTMLUListElement>(null);
  const searchField = useRef<HTMLInputElement>(null);

  const index = useMemo(
    () => searchIndex(episodes, doses, customOptions),
    [episodes, doses, customOptions],
  );
  // Typing stays quick: the list may follow a moment later.
  const applied = useDeferredValue(filters);
  const found = useMemo(
    () => filterEpisodes(episodes, applied, index),
    [episodes, applied, index],
  );
  const active = describeFilters(filters);
  const change = (next: Partial<Filters>) =>
    update({ filters: { ...filters, ...next }, episodesShown: STEP });

  if (episodes.length === 0) {
    return (
      <div>
        <p>{isComplete ? "No episodes recorded." : "No episodes on this device so far."}</p>
        <Button asChild className="mt-4">
          <Link href="/episodes/new">Add an episode</Link>
        </Button>
      </div>
    );
  }
  return (
    <>
      <Card>
        <Field label="Search" hint="Notes, symptoms and medication">
          {(props) => (
            <input
              {...props}
              ref={searchField}
              type="search"
              autoComplete="off"
              value={filters.search}
              onChange={(e) => change({ search: e.target.value })}
            />
          )}
        </Field>
        <Button
          variant="outline"
          className="mt-3 w-full"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          Filters
          <ChevronDown aria-hidden className={open ? "rotate-180" : undefined} />
        </Button>
        {open && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="From">
              {(props) => (
                <input
                  {...props}
                  type="date"
                  max={today}
                  value={filters.from ?? ""}
                  onChange={(e) => change({ from: e.target.value || null })}
                />
              )}
            </Field>
            <Field
              label="To"
              error={
                filters.from && filters.to && filters.to < filters.from
                  ? "This is before the From date."
                  : null
              }
            >
              {(props) => (
                <input
                  {...props}
                  type="date"
                  max={today}
                  value={filters.to ?? ""}
                  onChange={(e) => change({ to: e.target.value || null })}
                />
              )}
            </Field>
            <Field label="Severity">
              {(props) => (
                <select
                  {...props}
                  value={filters.severity ?? ""}
                  onChange={(e) =>
                    change({ severity: (e.target.value || null) as SeverityFilter | null })
                  }
                >
                  <option value="">Any</option>
                  {Object.entries(SEVERITY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Type">
              {(props) => (
                <select
                  {...props}
                  value={filters.type ?? ""}
                  onChange={(e) => change({ type: (e.target.value || null) as EpisodeType | null })}
                >
                  <option value="">Any</option>
                  {EPISODE_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
        )}
      </Card>
      <div className="my-3 flex min-h-11 items-start justify-between gap-3">
        <div className="min-w-0">
          <p role="status" className="font-medium">
            {active.length > 0
              ? `${found.length} of ${count(episodes.length)}`
              : count(episodes.length)}
          </p>
          {active.length > 0 && (
            <ul aria-label="Filters in use" className="mt-1 flex flex-wrap gap-1.5 text-sm">
              {active.map((text) => (
                <li key={text} className="rounded-md border border-control px-2 break-words">
                  {text}
                </li>
              ))}
            </ul>
          )}
        </div>
        {active.length > 0 && (
          <Button
            variant="outline"
            onClick={() => {
              change(NO_FILTERS);
              // The button goes away, so focus needs somewhere to be.
              searchField.current?.focus();
            }}
          >
            Clear<span className="sr-only"> filters</span>
          </Button>
        )}
      </div>
      {found.length === 0 && <p className="text-text-muted">Nothing matches these filters.</p>}
      <ul ref={list} aria-label="Episodes" className="space-y-2">
        {found.slice(0, episodesShown).map((episode) => (
          <li key={episode.id}>
            <EpisodeRow episode={episode} />
          </li>
        ))}
      </ul>
      <ShowMore
        list={list}
        shown={episodesShown}
        total={found.length}
        onChange={(shown) => update({ episodesShown: shown })}
      />
    </>
  );
}

const count = (n: number) => `${n} ${n === 1 ? "episode" : "episodes"}`;
