import "server-only";
import { z } from "zod";

const schema = z
  .object({
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    DATABASE_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(10),
    APP_URL: z.url({ protocol: /^https?$/ }),
    AUTH_SECRET: z.string().min(32),
    SMTP_URL: z.url({ protocol: /^smtps?$/ }),
    EMAIL_FROM: z.string().includes("@"),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  })
  .refine((e) => !e.GOOGLE_CLIENT_ID === !e.GOOGLE_CLIENT_SECRET, {
    path: ["GOOGLE_CLIENT_ID"],
    message: "set both Google variables or neither",
  });

export type Env = z.infer<typeof schema>;

/** Reports variable names and reasons, never values, since some are secrets. */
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
