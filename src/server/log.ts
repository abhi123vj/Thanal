import "server-only";

const levels = { debug: 10, info: 20, warn: 30, error: 40 } as const;
type Level = keyof typeof levels;

/**
 * One JSON line on stdout. Pass codes and IDs only: never record content,
 * request bodies or raw error messages, which can quote both (SEC-9).
 */
export function log(
  level: Level,
  event: string,
  fields: Record<string, string | number | boolean | undefined> = {},
) {
  const minimum = process.env.LOG_LEVEL as Level | undefined;
  if (levels[level] < (levels[minimum ?? "info"] ?? levels.info)) return;
  const line = { ...fields, time: new Date().toISOString(), level, event };
  process.stdout.write(`${JSON.stringify(line)}\n`);
}

/** The PostgreSQL or Node error code, which is safe to log. */
export function errorCode(error: unknown): string {
  for (let e = error; e instanceof Error; e = e.cause) {
    if ("code" in e && typeof e.code === "string") return e.code;
  }
  return "unknown";
}
