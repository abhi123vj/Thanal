// Kept apart from instrumentation.ts, which is also compiled for the Edge
// runtime, where process.exit does not exist.
import { getEnv } from "./server/env";
import { log } from "./server/log";

try {
  getEnv();
} catch (error) {
  log("error", "invalid_configuration", {
    // parseEnv messages contain variable names, never values.
    reason: error instanceof Error ? error.message : "unknown",
  });
  process.exit(1);
}
