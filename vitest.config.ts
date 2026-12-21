/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { defineConfig, type TestProjectConfiguration } from "vitest/config";

const exclude = ["**/node_modules/**", "**/.git/**", "**/dist/**", "**/repo/**"];
const hookTimeout = 30_000;
// BlinkID Verify Wasm loads its module in beforeAll. CI runners can exceed 30s.
const blinkIdVerifyWasmHookTimeout = 60_000;

function project(
  name: string,
  root: string,
  configFile?: string,
  projectHookTimeout = hookTimeout,
): TestProjectConfiguration {
  return {
    ...(configFile ? { extends: `${root}/${configFile}` } : {}),
    root,
    test: {
      hookTimeout: projectHookTimeout,
      name,
      exclude,
    },
  };
}

export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      include: [
        "packages/**/src/**/*.{js,jsx,ts,tsx,mjs,mts,cjs,cts}",
        "packages/**/scripts/**/*.{js,jsx,ts,tsx,mjs,mts,cjs,cts}",
        "packages/shared/repo-utils/*.{js,ts,mjs,mts,cjs,cts}",
      ],
      exclude: [...exclude, "**/*.d.ts"],
      reporter: ["text", "html", "json-summary"],
    },
    hookTimeout,
    passWithNoTests: true,
    projects: [
      project("@microblink/analytics", "packages/shared/analytics", "vitest.config.ts"),
      project("@microblink/blinkcard", "packages/blinkcard/blinkcard", "vite.config.mts"),
      project("@microblink/blinkcard-core", "packages/blinkcard/blinkcard-core", "vite.config.mts"),
      project("@microblink/blinkcard-ux-manager", "packages/blinkcard/blinkcard-ux-manager", "vite.config.mts"),
      project("@microblink/blinkcard-worker", "packages/blinkcard/blinkcard-worker", "vite.config.mts"),
      project("@microblink/blinkid", "packages/blinkid/blinkid", "vite.config.mts"),
      project("@microblink/blinkid-core", "packages/blinkid/blinkid-core", "vitest.config.ts"),
      project("@microblink/blinkid-ux-manager", "packages/blinkid/blinkid-ux-manager", "vite.config.mts"),
      project("@microblink/blinkid-verify", "packages/blinkid-verify/blinkid-verify", "vite.config.mts"),
      project("@microblink/blinkid-verify-core", "packages/blinkid-verify/blinkid-verify-core", "vitest.config.ts"),
      project(
        "@microblink/blinkid-verify-ux-manager",
        "packages/blinkid-verify/blinkid-verify-ux-manager",
        "vite.config.mts",
      ),
      project(
        "@microblink/blinkid-verify-wasm",
        "packages/blinkid-verify/blinkid-verify-wasm",
        "vite.config.mts",
        blinkIdVerifyWasmHookTimeout,
      ),
      project("@microblink/blinkid-wasm", "packages/blinkid/blinkid-wasm"),
      project("@microblink/blinkid-worker", "packages/blinkid/blinkid-worker", "vite.config.mts"),
      project("@microblink/camera-manager", "packages/camera-manager", "vitest.config.ts"),
      project("@microblink/core-common", "packages/shared/core-common", "vitest.config.ts"),
      project("@microblink/feedback-stabilizer", "packages/shared/feedback-stabilizer", "vitest.config.ts"),
      project("@microblink/repo-utils", "packages/shared/repo-utils", "vitest.config.mts"),
      project("@microblink/ux-common", "packages/shared/ux-common", "vitest.config.ts"),
      project("@microblink/wasm-common", "packages/shared/wasm-common"),
      project("@microblink/worker-common", "packages/shared/worker-common", "vitest.config.ts"),
    ],
  },
});
