import {
  discardFailures,
  type FailedWrite,
  getFailures,
  type RawRecord,
  replayKeptChanges,
  retryFailures,
  watchCollection,
  watchDocument,
  watchFailures,
  withFailures,
} from "@/lib/firebase/records";
import { type Profile, profileSchema } from "@/features/account/domain/profile";
import { type Episode, episodeFieldsSchema, newestFirst } from "@/features/episodes/domain/episode";
import {
  type Dose,
  doseFieldsSchema,
  type Medication,
  medicationFieldsSchema,
} from "@/features/medications/domain/medication";
import { type CustomOption, customOptionFieldsSchema } from "@/features/options/domain/options";
import { type CheckIn, checkInFieldsSchema } from "@/features/check-ins/domain/check-in";

export { discardFailures, retryFailures };

/** Every collection under a user. Export and deletion must cover all of them. */
export const COLLECTIONS = [
  "episodes",
  "medications",
  "medicationLogs",
  "customOptions",
  "checkIns",
] as const;
type CollectionName = (typeof COLLECTIONS)[number];

export type Records = {
  userId: string;
  /** "error" means the records could not be read: never show it as empty. */
  status: "loading" | "ready" | "error";
  /** null: no consent yet. Only meaningful when status is "ready". */
  profile: Profile | null;
  /** Newest first. */
  episodes: Episode[];
  /** By name. Includes archived ones. */
  medications: Medication[];
  /** Newest first. */
  doses: Dose[];
  /** Oldest first. Includes archived ones. */
  customOptions: CustomOption[];
  /** Newest first. One a day at most. */
  checkIns: CheckIn[];
  /** IDs of records not yet confirmed by the server. */
  pendingIds: ReadonlySet<string>;
  /** Something on this device has not reached the server. */
  hasUnsynced: boolean;
  /** The server has confirmed every list, so nothing newer is missing. */
  isComplete: boolean;
  /** Changes the server refused. They stay visible in the lists above. */
  failedCount: number;
  /** Records that exist but could not be understood by this version. */
  unreadableCount: number;
};

type Parser<T> = { safeParse(value: unknown): { success: true; data: T } | { success: false } };

type State = {
  profile?: { record: RawRecord | null; fromCache: boolean };
  lists: Partial<Record<CollectionName, { records: RawRecord[]; fromCache: boolean }>>;
  failed: boolean;
};

export function buildRecords(
  userId: string,
  state: State,
  failures: readonly FailedWrite[],
): Records {
  const pendingIds = new Set<string>();
  let unreadableCount = 0;

  function read<T extends object>(name: CollectionName, schema: Parser<T>) {
    const raw = withFailures(`users/${userId}/${name}`, state.lists[name]?.records ?? [], failures);
    const parsed: { item: T & { id: string }; created: number }[] = [];
    for (const record of raw) {
      if (record.pending) pendingIds.add(record.id);
      const result = schema.safeParse(record.data);
      if (!result.success) {
        unreadableCount += 1;
        continue;
      }
      const created: unknown = record.data.createdAt;
      parsed.push({
        item: { ...result.data, id: record.id },
        created: created instanceof Date ? created.getTime() : Infinity,
      });
    }
    return parsed.sort((a, b) => a.created - b.created).map((p) => p.item);
  }

  const profileRecord = state.profile?.record ?? null;
  const profile = profileRecord ? profileSchema.safeParse(profileRecord.data) : null;
  const lists = COLLECTIONS.map((name) => state.lists[name]);
  // An empty answer from the cache only means nothing has been downloaded yet.
  const profileKnown = state.profile && (state.profile.record || !state.profile.fromCache);

  const records = {
    episodes: read("episodes", episodeFieldsSchema).sort(newestFirst),
    medications: read("medications", medicationFieldsSchema).sort((a, b) =>
      a.name.localeCompare(b.name),
    ),
    doses: read("medicationLogs", doseFieldsSchema).sort(
      (a, b) => b.takenAt.getTime() - a.takenAt.getTime(),
    ),
    customOptions: read("customOptions", customOptionFieldsSchema),
    // The ID must be the date, so a record cannot claim another day.
    checkIns: read("checkIns", checkInFieldsSchema)
      .filter((c) => c.id === c.date)
      .sort((a, b) => b.date.localeCompare(a.date)),
  };
  return {
    userId,
    status: state.failed
      ? "error"
      : profileKnown && lists.every(Boolean)
        ? "ready"
        : "loading",
    profile: profile?.success ? profile.data : null,
    ...records,
    pendingIds,
    hasUnsynced:
      pendingIds.size > 0 || failures.length > 0 || (profileRecord?.pending ?? false),
    isComplete: lists.every((l) => l && !l.fromCache) && state.profile?.fromCache === false,
    failedCount: failures.length,
    unreadableCount,
  };
}

/** Follows everything the user has. Statistics need all of it anyway (D-16). */
export function watchRecords(userId: string, onChange: (records: Records) => void): () => void {
  const state: State = { lists: {}, failed: false };
  void replayKeptChanges(userId);
  const publish = () => onChange(buildRecords(userId, state, getFailures()));
  const onError = () => {
    state.failed = true;
    publish();
  };
  const stops = [
    watchDocument(
      `users/${userId}`,
      (record, fromCache) => {
        state.profile = { record, fromCache };
        publish();
      },
      onError,
    ),
    ...COLLECTIONS.map((name) =>
      watchCollection(
        `users/${userId}/${name}`,
        (records, fromCache) => {
          state.lists[name] = { records, fromCache };
          publish();
        },
        onError,
      ),
    ),
    watchFailures(publish),
  ];
  return () => stops.forEach((stop) => stop());
}
