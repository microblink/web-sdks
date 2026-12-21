# @microblink/blinkid-worker

## 8004.0.0

### Patch Changes

- Updated the `ping.sdk.init.start` analytics event to schema version `4.0.0`. Its `platformDetails` now always reports the Wasm variant and no longer marks the build as `lightweight`.
- Updated dependencies
  - @microblink/blinkid-wasm@8004.0.0

## 8003.0.0

### Minor Changes

- Adds scanning setting presets to `BlinkIdWorker`. Build preset settings after initialization and pass them to
  `createScanningSession`:

  ```ts
  import { loadBlinkIdCore } from "@microblink/blinkid-core";

  const blinkIdCore = await loadBlinkIdCore({ licenseKey: "your-license-key" });
  const sessionSettings = await blinkIdCore.buildDocumentVideoSettings({
    scenario: "general",
    quality: "high-accuracy",
    captureEnvironment: "hand-held",
  });

  const scanningSession = await blinkIdCore.createScanningSession(sessionSettings);
  ```

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@8003.0.0

## 8002.0.1

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@8002.0.1

## 8002.0.0

### Patch Changes

- Speeds up BlinkID initialization by compiling WebAssembly while it downloads. Resources served without the `application/wasm` content type or environments without streaming compilation continue to use buffered compilation.
- Updated dependencies
  - @microblink/blinkid-wasm@8002.0.0
  - @microblink/analytics@2.1.0

## 8001.0.1

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@8001.0.1

## 8001.0.0

### Major Changes

- **Breaking:** `DocumentClassInfo.country`, `region`, and `type` are now wrapper objects (`{ id?, rawValue }`) instead of plain string values. `id` carries the strongly-typed kebab-case value (`Country` / `Region` / `DocumentType`) when the document class is known at build time; `rawValue` always carries the raw classification token from the document knowledge database, including OTA-delivered document classes unknown at build time. Update comparisons such as `documentClassInfo.country === "usa"` to `documentClassInfo.country?.id === "usa"`, and use `id ?? rawValue` when displaying values. This affects `redactionSettingsResolver`, `addDocumentClassFilter`, `addOnDocumentFilteredCallback`, and the `documentClassInfo` fields on process and scanning results.
  - Added the `DocumentClassComponent`, `DocumentClassCountry`, `DocumentClassRegion`, and `DocumentClassDocumentType` types.
  - `countryName` and the ISO country-code fields on `DocumentClassInfo` are unchanged (plain strings, empty when unknown), and `documentClassInfo` on results remains non-optional — an unclassified document still yields `undefined` components and empty strings.
  - Updated the native bindings to the new document classification API (enum identifiers renamed to `CountryID` / `RegionID` / `DocumentTypeID`; document class construction now goes through the document knowledge database). Unrecognized classification strings passed to `getDefaultRedactionSettings` no longer abort the Wasm module; they are forwarded as raw values instead.
- Renamed `DocumentClassInfo.type` to `DocumentClassInfo.documentType` to align with other platforms.
  - Migration: replace `documentClassInfo.type` with `documentClassInfo.documentType`.
- Updated dependencies
  - @microblink/analytics@2.0.2
  - @microblink/blinkid-wasm@8001.0.0
  - @microblink/worker-common@1.0.5

## 8000.0.1

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@8000.0.1

## 8000.0.0

### Major Changes

- Aligns the BlinkID worker Comlink API with the v8000 runtime and Wasm bindings. This is a breaking change for integrations that called the worker API directly against the 7.x surface.
- For the full upgrade guide, see the [BlinkID v8000 migration guide](https://docs.microblink.com/blinkid/migration-v8000).
- Re-exports trimmed result and session types from `@microblink/blinkid-wasm` (including `barcodeImage` and tightened `FieldType`). Adds `getResolvedSessionSettings()` on the scanning session.
- Replaces 7.x session anonymization settings with a result-time redaction API. Remove `scanningSettings.anonymizationMode` and `scanningSettings.customDocumentAnonymizationSettings` from `BlinkIdSessionSettings`. Use `RedactionSettings` and `RedactionMode` instead. Pass an optional `redactionSettingsResolver` in the second argument to `BlinkIdWorker.createScanningSession` (`BlinkIdCreateScanningSessionOptions`). The resolver receives the classified `DocumentClassInfo` and returns `RedactionSettings`, or `null` / `undefined` for SDK defaults. When configured, `session.getResult()` applies the resolved settings automatically. Exposes `BlinkIdWorker.getDefaultRedactionSettings(documentClassInfo)` to seed per-document rules. Map legacy `DocumentAnonymizationSettings` to `RedactionSettings` (`documentNumberAnonymizationSettings` → `documentNumberRedactionSettings`; per-document filters move into resolver logic keyed off `DocumentClassInfo`).

### Other Changes

- Updated dependencies
  - @microblink/blinkid-wasm@8000.0.0
  - @microblink/worker-common@1.0.4

## 7.8.0

### Minor Changes

- Updated dependencies
  - @microblink/analytics@2.0.1
  - @microblink/blinkid-wasm@7.8.0

## 7.7.4

### Patch Changes

- Updated analytics package
- Updated dependencies
  - @microblink/analytics@2.0.0
  - @microblink/blinkid-wasm@7.7.4

## 7.7.3

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@7.7.3
  - @microblink/analytics@1.0.2
  - @microblink/worker-common@1.0.3

## 7.7.2

### Patch Changes

- Added crash reporting for worker runtime failures, unhandled promise rejections, Wasm aborts, session creation failures, session method failures, and frame-transfer failures.
- Flushes init-time pinglets only when BlinkID SDK initialization fails, preventing successful initialization from sending queued analytics prematurely.
- Updated dependencies
  - @microblink/worker-common@1.0.2
  - @microblink/analytics@1.0.1
  - @microblink/blinkid-wasm@7.7.2

## 7.7.1

### Patch Changes

- Removed unused analytics flushing points and aligned analytics flushing behavior across workers.
- Fixed a missing analytics event when a session ends.
- Added comprehensive tests for licensing analytics.
- Fixed missing analytics events for crashes during SDK and Wasm initialization.
- Updated dependencies
  - @microblink/blinkid-wasm@7.7.1
  - @microblink/worker-common@1.0.1

## 7.7.0

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@7.7.0

## 7.6.4

### Patch Changes

- Now uses `@microblink/worker-common` for shared worker and Wasm utilities (resource path building, cross-origin worker URL handling, licensing helpers, Wasm feature detection, error types).
- Deprecated `createBlinkIdScanningSession`; use `createScanningSession` instead.
- Updated dependencies
  - @microblink/blinkid-wasm@7.6.4
  - @microblink/worker-common@1.0.0

## 7.6.3

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@7.6.3

## 7.6.2

### Patch Changes

- Fixes `microblinkProxyUrl` handling
  - Prevent an extra ping to the Microblink server when a proxy URL is configured (previously one redundant request was sent).
  - Preserve the user-provided path when using a proxy URL (previously the path was removed).
- Updated dependencies
  - @microblink/blinkid-wasm@7.6.2

## 7.6.1

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@7.6.1

## 7.6.0

### Minor Changes

- Add support for ping v3

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@7.6.0

## 7.5.0

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@7.5.0

## 7.4.3

### Patch Changes

- Bump versions
- Updated dependencies
  - @microblink/blinkid-wasm@7.4.3

## 7.4.2

### Patch Changes

- Improved `loadBlinkIdCore()` callback. `loadProgress` is now called even when resources response does not have `Content-Length` header
- Updated dependencies
  - @microblink/blinkid-wasm@7.4.2

## 7.4.1

### Patch Changes

- Enhance error handling in `BlinkIdWorker`
  - Introduced `LicenseError` class to handle licence unlock failures, including a specific error code.
  - Exported `ProxyUrlValidationError` class for external usage.

## 7.4.0

### Minor Changes

- Improved documentation
- Updated dependencies
  - @microblink/blinkid-wasm@7.4.0

## 7.3.2

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@7.3.2

## 7.3.1

### Patch Changes

- Fixed an issue where BlinkIdModule.worker.mjs was incorrectly requested over the network.

## 7.3.0

### Minor Changes

- Updated dependencies
  - @microblink/blinkid-wasm@7.3.0

## 7.2.2

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@7.2.2

## 7.2.1

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@7.2.1

## 7.2.0

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@7.2.0

## 7.1.0

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@7.1.0

## 7.0.1

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-wasm@7.0.1
