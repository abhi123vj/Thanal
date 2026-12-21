"use client";

import { ChevronDown, X } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { EPISODE_TYPES } from "@/features/episodes/domain/episode";
import { symptomLabel } from "@/features/options/domain/options";
import { useRecords } from "@/features/records/components/records-provider";
import { loggedNames } from "../domain/doses";
import {
  describeFilters,
  dosesByEpisode,
  filterEpisodes,
  type Filters,
  NO_FILTERS,
  searchIndex,
  SEVERITY_FILTERS,
  type Sort,
  sortEpisodes,
  SORTS,
  STATUS_FILTERS,
} from "../domain/filter";
import { DateFilter } from "./date-filter";
import { EpisodeEntry, groupEpisodes } from "./episode-entry";
import { type HistoryState, STEP } from "./history-state";
import { ShowMore } from "./show-more";

export function ListView({
  state: { filters, sort, episodesShown },
  update,
}: {
  state: HistoryState;
  update: (change: Partial<HistoryState>) => void;
}) {
  const text = useText();
  const { t } = text;
  const { episodes, doses, customOptions, isComplete } = useRecords();
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const searchField = useRef<HTMLInputElement>(null);

  const linked = useMemo(() => dosesByEpisode(doses), [doses]);
  const index = useMemo(
    () => searchIndex(episodes, linked, customOptions),
    [episodes, linked, customOptions],
  );
  // Typing stays quick: the list may follow a moment later.
  const applied = useDeferredValue(filters);
  const found = useMemo(
    () => sortEpisodes(filterEpisodes(episodes, applied, index, linked), sort),
    [episodes, applied, index, linked, sort],
  );
  // Only what was recorded is offered, so no choice is a dead end by itself.
  const medications = useMemo(() => loggedNames([...linked.values()].flat()), [linked]);
  const symptoms = useMemo(
    () =>
      [...new Set(episodes.flatMap((e) => e.symptomIds))]
        .map((id) => ({ id, label: symptomLabel(text, id, customOptions) }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [episodes, text, customOptions],
  );
  const active = describeFilters(text, filters, customOptions);
  const change = (next: Partial<Filters>) =>
    update({ filters: { ...filters, ...next }, episodesShown: STEP });
  // The button pressed goes away, so focus needs somewhere to be.
  const clear = (next: Partial<Filters>) => {
    change(next);
    searchField.current?.focus();
  };

  if (episodes.length === 0) {
    return (
      <div>
        <p>{isComplete ? t("history.noEpisodes") : t("history.noEpisodesHere")}</p>
        <Button asChild className="mt-4">
          <Link href="/episodes/new">{t("history.addEpisode")}</Link>
        </Button>
      </div>
    );
  }

  const shown = found.slice(0, episodesShown);
  // By length or severity, neighbours are from different months, so each says its own.
  const byDate = sort === "newest" || sort === "oldest";
  const groups = byDate ? groupEpisodes(shown) : [{ month: null, episodes: shown }];
  return (
    <div className="grid items-start gap-x-8 gap-y-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div>
        <Field label={t("history.search")} hint={t("history.searchHint")}>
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
          className="mt-3 w-full lg:hidden"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {t("history.filters")}
          <ChevronDown aria-hidden className={open ? "rotate-180" : undefined} />
        </Button>
        {/* Always open beside the list, where there is room. */}
        <div
          className={`mt-3 gap-3 sm:grid-cols-2 lg:mt-4 lg:grid lg:grid-cols-1 ${open ? "grid" : "hidden"}`}
        >
          <DateFilter from={filters.from} to={filters.to} onChange={change} />
          <Select
            label={t("episode.severity")}
            value={filters.severity}
            options={SEVERITY_FILTERS.map((id) => ({ id, label: t(`labels.severityFilter.${id}`) }))}
            onChange={(severity) => change({ severity })}
          />
          <Select
            label={t("common.type")}
            value={filters.type}
            options={EPISODE_TYPES.map((id) => ({ id, label: t(`labels.type.${id}`) }))}
            onChange={(type) => change({ type })}
          />
          <Select
            label={t("history.statusLabel")}
            value={filters.status}
            options={STATUS_FILTERS.map((id) => ({ id, label: t(`history.status.${id}`) }))}
            onChange={(status) => change({ status })}
          />
          {medications.length > 0 && (
            <Select
              label={t("history.medicationUsed")}
              value={filters.medication}
              options={medications.map((name) => ({ id: name, label: name }))}
              onChange={(medication) => change({ medication })}
            />
          )}
          {symptoms.length > 0 && (
            <Select
              label={t("history.symptom")}
              value={filters.symptom}
              options={symptoms}
              onChange={(symptom) => change({ symptom })}
            />
          )}
        </div>
      </div>
      <div className="min-w-0">
        <div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p role="status" className="font-medium">
            {active.length > 0
              ? t("common.outOf", {
                  count: found.length,
                  total: t("units.episodes", { count: episodes.length }),
                })
              : t("units.episodes", { count: episodes.length })}
          </p>
          <label className="flex items-center gap-2">
            <span className="shrink-0 text-sm text-text-muted">{t("history.sort.label")}</span>
            <select
              className="min-h-11 min-w-0 rounded-xl border border-control bg-surface px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
              value={sort}
              onChange={(e) => update({ sort: e.target.value as Sort, episodesShown: STEP })}
            >
              {SORTS.map((id) => (
                <option key={id} value={id}>
                  {t(`history.sort.${id}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {active.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <ul aria-label={t("history.filtersInUse")} className="flex min-w-0 flex-wrap gap-2">
              {active.map(({ filter, words }) => (
                <li key={filter} className="min-w-0">
                  <button
                    type="button"
                    aria-label={t("history.removeFilter", { words })}
                    className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-xl border border-control bg-surface px-3 text-left text-sm outline-none hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring"
                    onClick={() => clear({ [filter]: NO_FILTERS[filter] })}
                  >
                    <span className="min-w-0 wrap-anywhere">{words}</span>
                    <X aria-hidden className="size-4 shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
            <Button variant="ghost" className="text-primary-strong" onClick={() => clear(NO_FILTERS)}>
              {t.rich("history.clearFilters", {
                hidden: (words) => <span className="sr-only">{words}</span>,
              })}
            </Button>
          </div>
        )}
        {(sort === "longest" || sort === "severest") && (
          <p className="mb-3 text-sm text-text-muted">{t(`history.sort.${sort}Note`)}</p>
        )}
        {found.length === 0 && <p className="text-text-muted">{t("history.noMatch")}</p>}
        <div ref={list} className="space-y-6">
          {groups.map(({ month, episodes: inGroup }) => (
            <section key={month ?? "all"}>
              {month && <h2 className="mb-2 text-lg font-semibold">{text.month(month)}</h2>}
              {inGroup.length > 0 && (
                <ul
                  aria-label={
                    month
                      ? `${t("history.episodes")}, ${text.month(month)}`
                      : t("history.episodes")
                  }
                  className="divide-y divide-border rounded-card border border-border bg-surface p-1 shadow-soft"
                >
                  {inGroup.map((episode) => (
                    <li key={episode.id}>
                      <EpisodeEntry
                        episode={episode}
                        doses={linked.get(episode.id) ?? []}
                        customOptions={customOptions}
                        withMonth={!month}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
        <ShowMore
          list={list}
          shown={episodesShown}
          total={found.length}
          onChange={(count) => update({ episodesShown: count })}
        />
      </div>
    </div>
  );
}

/** One answer or any. */
export function Select<T extends string>({
  label,
  value,
  options,
  any,
  onChange,
}: {
  label: string;
  value: T | null;
  options: readonly { id: T; label: string }[];
  /** The words for no choice. "Any" when left out. */
  any?: string;
  onChange: (value: T | null) => void;
}) {
  const { t } = useText();
  return (
    <Field label={label}>
      {(props) => (
        <select
          {...props}
          value={value ?? ""}
          onChange={(e) => onChange(options.find((o) => o.id === e.target.value)?.id ?? null)}
        >
          <option value="">{any ?? t("common.any")}</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
