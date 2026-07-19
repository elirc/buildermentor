import { defineConfig } from "@playwright/test";

// Requires the dev stack running: make dev (or db + api + web separately).
export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:5173",
    trace: "retain-on-failure",
  },
});
