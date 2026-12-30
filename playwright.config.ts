import { defineConfig, devices } from "@playwright/test";

// Une vraie base Postgres locale : DATABASE_URL=postgresql://…@localhost/… npm run e2e
const PORT = 3100;
export default defineConfig({
  testDir: "tests",
  timeout: 420_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: "list",
  use: { baseURL: process.env.BASE ?? `http://localhost:${PORT}`, trace: "off", actionTimeout: 12_000 },
  projects: [
    { name: "chromium", use: { ...devices["Pixel 7"] } },
    { name: "webkit", use: { ...devices["iPhone 13"] } },
  ],
  webServer: process.env.BASE ? undefined : { command: `npx next start -p ${PORT}`, port: PORT, reuseExistingServer: false },
});
