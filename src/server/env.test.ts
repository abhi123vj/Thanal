import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

const valid = {
  DATABASE_URL: "postgresql://app:pw@localhost:5432/thanal",
  APP_URL: "http://localhost:3000",
  AUTH_SECRET: "x".repeat(32),
  SMTP_URL: "smtp://localhost:1025",
  EMAIL_FROM: "Thanal <hello@example.test>",
};

describe("parseEnv", () => {
  it("accepts the required variables and applies defaults", () => {
    expect(parseEnv(valid)).toMatchObject({
      DATABASE_POOL_SIZE: 10,
      PORT: 3000,
      LOG_LEVEL: "info",
    });
  });

  it.each(Object.keys(valid))("refuses a missing or empty %s", (name) => {
    expect(() => parseEnv({ ...valid, [name]: undefined })).toThrow(name);
    expect(() => parseEnv({ ...valid, [name]: "" })).toThrow(name);
  });

  it("requires both Google variables or neither", () => {
    expect(() => parseEnv({ ...valid, GOOGLE_CLIENT_ID: "id" })).toThrow(
      "GOOGLE_CLIENT_ID",
    );
    expect(
      parseEnv({ ...valid, GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "s" }),
    ).toMatchObject({ GOOGLE_CLIENT_ID: "id" });
  });

  it("never puts a value in the error", () => {
    const bad = {
      ...valid,
      AUTH_SECRET: "short-secret",
      DATABASE_URL: "mysql://app:hunter2@localhost/thanal",
    };
    expect(() => parseEnv(bad)).toThrow(/AUTH_SECRET/);
    expect(() => parseEnv(bad)).not.toThrow(/short-secret|hunter2/);
  });
});
