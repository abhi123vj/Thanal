import "server-only";
import { z } from "zod";

const schema = z
  .object({
    FIREBASE_PROJECT_ID: z.string(),
    FIREBASE_API_KEY: z.string(),
    FIREBASE_AUTH_DOMAIN: z.string(),
    FIREBASE_APP_ID: z.string(),
    // Local development and tests only.
    FIREBASE_AUTH_EMULATOR_URL: z.url({ protocol: /^http$/ }).optional(),
    FIRESTORE_EMULATOR_HOST: z.string().optional(),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
    // Optional. Open-Meteo's free service needs no key, but is for
    // non-commercial use; a key moves Home's weather to its paid service.
    OPEN_METEO_API_KEY: z.string().optional(),
  })
  .refine((e) => !e.FIREBASE_AUTH_EMULATOR_URL === !e.FIRESTORE_EMULATOR_HOST, {
    path: ["FIRESTORE_EMULATOR_HOST"],
    message: "set both emulator variables or neither",
  })
  // Mixing an emulator with a real project would be easy to miss. "demo-"
  // projects cannot exist, so nothing real is reachable by accident.
  .refine(
    (e) =>
      !e.FIRESTORE_EMULATOR_HOST === !e.FIREBASE_PROJECT_ID.startsWith("demo-"),
    {
      path: ["FIREBASE_PROJECT_ID"],
      message: "use a demo- project with the emulators, and only with them",
    },
  );

export type Env = z.infer<typeof schema>;

/** Reports variable names and reasons, never values, so logs stay clean. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  // Compose and CI pass unset variables as empty strings.
  const present = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== ""),
  );
  const result = schema.safeParse(present);
  if (result.success) return result.data;
  const problems = result.error.issues.map(
    (issue) => `${issue.path.join(".")}: ${issue.message}`,
  );
  throw new Error(`Invalid configuration. ${problems.join("; ")}`);
}

let cached: Env | undefined;

/** Read lazily, so that building the image needs no configuration. */
export function getEnv(): Env {
  return (cached ??= parseEnv(process.env));
}

/** The part of the configuration that is sent to the browser. */
export function getFirebaseSettings() {
  const env = getEnv();
  return {
    apiKey: env.FIREBASE_API_KEY,
    authDomain: env.FIREBASE_AUTH_DOMAIN,
    projectId: env.FIREBASE_PROJECT_ID,
    appId: env.FIREBASE_APP_ID,
    authEmulatorUrl: env.FIREBASE_AUTH_EMULATOR_URL,
    firestoreEmulatorHost: env.FIRESTORE_EMULATOR_HOST,
  };
}
