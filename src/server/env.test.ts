import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

const valid = {
  FIREBASE_PROJECT_ID: "example",
  FIREBASE_API_KEY: "example-key",
  FIREBASE_AUTH_DOMAIN: "example.firebaseapp.com",
  FIREBASE_APP_ID: "1:1:web:1",
};
const emulators = {
  FIREBASE_AUTH_EMULATOR_URL: "http://localhost:59099",
  FIRESTORE_EMULATOR_HOST: "localhost:58080",
};

describe("parseEnv", () => {
  it("accepts the required variables and applies defaults", () => {
    expect(parseEnv(valid)).toMatchObject({ PORT: 3000, LOG_LEVEL: "info" });
  });

  it.each(Object.keys(valid))("refuses a missing or empty %s", (name) => {
    expect(() => parseEnv({ ...valid, [name]: undefined })).toThrow(name);
    expect(() => parseEnv({ ...valid, [name]: "" })).toThrow(name);
  });

  it("uses the emulators only with a demo project, and both together", () => {
    const demo = { ...valid, FIREBASE_PROJECT_ID: "demo-thanal" };
    expect(parseEnv({ ...demo, ...emulators })).toMatchObject(emulators);
    expect(() => parseEnv({ ...valid, ...emulators })).toThrow("demo-");
    expect(() => parseEnv(demo)).toThrow("demo-");
    expect(() =>
      parseEnv({ ...demo, FIRESTORE_EMULATOR_HOST: "localhost:58080" }),
    ).toThrow("both emulator");
  });

  it("never puts a value in the error", () => {
    const bad = { ...valid, PORT: "hunter2", FIREBASE_API_KEY: "" };
    expect(() => parseEnv(bad)).toThrow(/PORT/);
    expect(() => parseEnv(bad)).not.toThrow(/hunter2/);
  });
});
