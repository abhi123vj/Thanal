import { readFileSync } from "node:fs";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { serverTimestamp, setLogLevel } from "firebase/firestore";

/** Each file uses its own project, so files cannot clear each other's data. */
export function startEnvironment(projectId: `demo-${string}`) {
  setLogLevel("silent"); // Refusals are expected here.
  return initializeTestEnvironment({
    projectId,
    firestore: {
      host: "localhost",
      port: Number(process.env.FIRESTORE_EMULATOR_PORT ?? 58080),
      rules: readFileSync("firestore.rules", "utf8"),
    },
  });
}

export const profile = () => ({
  consentVersion: "2026-12",
  consentedAt: serverTimestamp(),
  theme: "system",
  hiddenOptionIds: [] as string[],
});
