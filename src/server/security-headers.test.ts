import { expect, it } from "vitest";
import { contentSecurityPolicy } from "./security-headers";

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
