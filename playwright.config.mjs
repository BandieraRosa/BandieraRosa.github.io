import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: ['**/e2e/*.spec.mjs', '**/accessibility/*.spec.mjs'],
  timeout: 45_000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4329',
    launchOptions: {
      executablePath: '/usr/bin/google-chrome',
      args: ['--no-sandbox'],
    },
  },
  webServer: {
    command: 'node tests/fixtures/serve-dist-with-headers.mjs',
    url: 'http://127.0.0.1:4329/',
    reuseExistingServer: false,
    timeout: 15_000,
  },
});
