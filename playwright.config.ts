import { defineConfig, devices } from "@playwright/test";

// scripts/e2e.sh starts the built image and sets E2E_BASE_URL.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: (["light", "dark"] as const).map((colorScheme) => ({
    name: `phone-${colorScheme}`,
    use: {
      ...devices["Desktop Chrome"],
      viewport: { width: 320, height: 640 },
      colorScheme,
    },
  })),
});
