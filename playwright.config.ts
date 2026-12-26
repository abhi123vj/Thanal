import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

// Thanal starts light on every device (D-72). The dark projects follow the
// device instead, or nothing would test the dark theme.
const followDevice = {
  cookies: [],
  origins: [
    { origin: new URL(baseURL).origin, localStorage: [{ name: "thanal-theme", value: "system" }] },
  ],
};

const phone = (colorScheme: "light" | "dark") => ({
  ...devices["Desktop Chrome"],
  viewport: { width: 320, height: 640 },
  colorScheme,
  ...(colorScheme === "dark" && { storageState: followDevice }),
});

// scripts/e2e.sh starts the built image and sets E2E_BASE_URL.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    ...(["light", "dark"] as const).map((colorScheme) => ({
      name: `phone-${colorScheme}`,
      grepInvert: /@timing/,
      use: phone(colorScheme),
    })),
    // Last, so that these measure the app and not the other tests.
    {
      name: "timing-light",
      grep: /@timing/,
      dependencies: ["phone-light", "phone-dark"],
      use: phone("light"),
    },
    { name: "timing-dark", grep: /@timing/, dependencies: ["timing-light"], use: phone("dark") },
  ],
});
