import { type Theme, THEMES } from "../domain/profile";

/**
 * Follows the profile on every page. Firestore is loaded on demand, so pages
 * for signed-out visitors stay small.
 */
export function watchProfile(
  userId: string,
  on: { theme: (theme: Theme) => void; removed: () => void },
): () => void {
  let stop: (() => void) | undefined;
  let stopped = false;
  let existed = false;
  void import("@/lib/firebase/records").then(({ watchDocument }) => {
    if (stopped) return;
    stop = watchDocument(
      `users/${userId}`,
      (record) => {
        if (record) {
          existed = true;
          const theme = THEMES.find((t) => t === record.data.theme);
          if (theme) on.theme(theme);
        } else if (existed) {
          existed = false;
          on.removed();
        }
      },
      () => {},
    );
  });
  return () => {
    stopped = true;
    stop?.();
  };
}
