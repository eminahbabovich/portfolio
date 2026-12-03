import { defineConfig, devices } from "@playwright/test";

const port = 4321;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "e2e",
      testIgnore: ["shots.spec.ts", "cv-pdf.spec.ts", "og.spec.ts"],
      use: { ...devices["Desktop Chrome"] },
    },
    // The same tests in the other engines and on phones, run with `npm run test:browsers`
    // (needs `npx playwright install firefox webkit` once).
    ...(
      [
        ["firefox", devices["Desktop Firefox"]],
        ["webkit", devices["Desktop Safari"]],
        ["iphone", devices["iPhone 14"]],
        ["pixel", devices["Pixel 7"]],
      ] as const
    ).map(([name, device]) => ({
      name,
      testIgnore: ["shots.spec.ts", "cv-pdf.spec.ts", "og.spec.ts"],
      use: { ...device },
    })),
    {
      // Design review screenshots, run with `npm run shots`.
      name: "shots",
      testMatch: "shots.spec.ts",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Photographs the share images into public/og/, run with `npm run og`.
      name: "og",
      testMatch: "og.spec.ts",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Prints /cv/ and /bs/cv/ to public/cv/, run with `npm run cv:pdf`.
      name: "cv",
      testMatch: "cv-pdf.spec.ts",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  // Test against the production build served by workerd, not the dev server.
  webServer: {
    command: `npm run build && npm run preview -- --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
