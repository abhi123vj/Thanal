import { expect, it } from "vitest";
import { contentSecurityPolicy, STATIC_HEADERS } from "./security-headers";

const real = { authDomain: "thanal.example", isDev: false };
const directive = (csp: string, name: string) =>
  csp.split("; ").find((d) => d.startsWith(`${name} `)) ?? "";

it("allows only this request's scripts, and no framing", () => {
  const csp = contentSecurityPolicy("abc", real);
  expect(directive(csp, "script-src")).toBe("script-src 'self' 'nonce-abc' 'strict-dynamic'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("upgrade-insecure-requests");
  expect(csp).not.toContain("unsafe-eval");
  expect(directive(csp, "frame-src")).toContain("https://thanal.example");
});

it("adds the emulators only when they are configured", () => {
  const csp = contentSecurityPolicy("abc", {
    ...real,
    authEmulatorUrl: "http://localhost:59099",
    firestoreEmulatorHost: "localhost:58080",
  });
  expect(directive(csp, "connect-src")).toContain("http://localhost:58080");
  expect(directive(csp, "frame-src")).toContain("http://localhost:59099");
  expect(csp).not.toContain("upgrade-insecure-requests");
  expect(contentSecurityPolicy("abc", real)).not.toContain("localhost");
});

it("lets only this site ask for the location, and talks to no weather provider", () => {
  expect(STATIC_HEADERS["Permissions-Policy"]).toContain("geolocation=(self)");
  const csp = contentSecurityPolicy("abc", real);
  expect(directive(csp, "connect-src")).not.toMatch(/open-meteo|openstreetmap/);
  expect(directive(csp, "img-src")).toBe("img-src 'self' data: blob: https://lh3.googleusercontent.com");
});
