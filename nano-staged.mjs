export default {
  "{apps,packages}/**/*.{ts,tsx,mts,cts}": "tsc-staged",
  "{apps,packages}/**/*.{js,cjs,mjs,jsx,ts,mts,cts,tsx}": "pnpm lint --max-warnings=0",
  "apps/**/*.{js,cjs,mjs,jsx,ts,mts,cts,tsx,css,md}": "pnpm exec oxfmt --check --no-error-on-unmatched-pattern",
  "packages/**/src/**/*.{js,cjs,mjs,jsx,ts,mts,cts,tsx,css,md}":
    "pnpm exec oxfmt --check --no-error-on-unmatched-pattern",
  "packages/blinkcard/blinkcard-worker/**/*.{js,cjs,mjs,jsx,ts,mts,cts,tsx}":
    "pnpm --dir packages/blinkcard/blinkcard-worker exec vitest related --run",
  "packages/blinkid-verify/blinkid-verify-worker/**/*.{js,cjs,mjs,jsx,ts,mts,cts,tsx}":
    "pnpm --dir packages/blinkid-verify/blinkid-verify-worker exec vitest related --run",
  "packages/blinkid/blinkid-worker/**/*.{js,cjs,mjs,jsx,ts,mts,cts,tsx}":
    "pnpm --dir packages/blinkid/blinkid-worker exec vitest related --run",
};
