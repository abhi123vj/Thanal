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

/**
 * Whether the server still has the profile. A cached read can briefly show it
 * missing, so ask before treating the account as removed. Unknown offline.
 */
export async function profileOnServer(userId: string): Promise<boolean | null> {
  const [{ doc, getDocFromServer }, { getDb }] = await Promise.all([
    import("firebase/firestore"),
    import("@/lib/firebase/firestore"),
  ]);
  try {
    return (await getDocFromServer(doc(getDb(), `users/${userId}`))).exists();
  } catch {
    return null;
  }
}
