import fs from "node:fs";
import { defineConfig } from "@playwright/test";

const executablePath =
  process.env.PLAYWRIGHT_EXECUTABLE_PATH ||
  (fs.existsSync("/usr/bin/google-chrome")
    ? "/usr/bin/google-chrome"
    : undefined);

export default defineConfig({
  testDir: "./tests",
  testMatch: ["**/e2e/*.spec.mjs", "**/accessibility/*.spec.mjs"],
  timeout: 45_000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4329",
    launchOptions: {
      ...(executablePath ? { executablePath } : {}),
      args: ["--no-sandbox"],
    },
  },
  webServer: {
    command: "node tests/fixtures/serve-dist-with-headers.mjs",
    url: "http://127.0.0.1:4329/",
    reuseExistingServer: false,
    timeout: 15_000,
  },
});
