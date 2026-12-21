import path from "path";

import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  publicDir: path.resolve(import.meta.dirname, "dist/simd"),
  test: {
    include: ["src/**/*.test.ts"],
    browser: {
      provider: playwright(),
      enabled: true,
      headless: true,
      trace: {
        mode: "off",
        screenshots: false,
      },
      screenshotFailures: false,
      instances: [
        {
          browser: "chromium",
        },
      ],
    },
    // Module startup in beforeAll can exceed the workspace default of 30s on CI runners.
    hookTimeout: 60_000,
    setupFiles: ["./vitest.setup.mts"],
  },
});
