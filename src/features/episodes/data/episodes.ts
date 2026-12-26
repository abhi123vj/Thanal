import { commit, type Write } from "@/lib/firebase/records";
import { type Episode, type EpisodeFields, episodeFieldsSchema } from "../domain/episode";

const path = (userId: string, id: string) => `users/${userId}/episodes/${id}`;

/** Throws a ZodError if invalid. Otherwise already saved on this device. */
export function createEpisode(userId: string, fields: EpisodeFields): string {
  const id = crypto.randomUUID();
  const { updates, warning, ...data } = episodeFieldsSchema.parse(fields);
  // Written only once there is one (D-60, D-71): older rules refuse these
  // fields, and a start must never depend on which rules are deployed.
  commit([
    {
      kind: "create",
      path: path(userId, id),
      data: { ...data, ...(updates.length > 0 && { updates }), ...(warning && { warning }) },
    },
  ]);
  return id;
}

/** Sends only the changed fields, so edits on two devices can both survive. */
export function updateEpisode(
  userId: string,
  episode: Episode,
  changes: Partial<EpisodeFields>,
): void {
  episodeFieldsSchema.parse({ ...episode, ...changes });
  commit([{ kind: "update", path: path(userId, episode.id), data: changes }]);
}

/** Doses are kept and lose their link in the same batch (EP-8). */
export function deleteEpisode(
  userId: string,
  episodeId: string,
  doses: readonly { id: string; episodeId: string | null }[],
): void {
  const unlink = doses
    .filter((d) => d.episodeId === episodeId)
    .map((d): Write => ({
      kind: "update",
      path: `users/${userId}/medicationLogs/${d.id}`,
      data: { episodeId: null },
    }));
  commit([...unlink, { kind: "delete", path: path(userId, episodeId) }]);
}
