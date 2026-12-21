/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

import { version } from "./package.json" with { type: "json" };

export default defineConfig({
  define: {
    __PACKAGE_VERSION__: JSON.stringify(version),
  },
  test: {
    browser: {
      enabled: true,
      provider: playwright(),
      screenshotFailures: false,
      headless: true,
      instances: [
        {
          browser: "chromium",
        },
      ],
    },
  },
});
