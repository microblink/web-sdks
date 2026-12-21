# @microblink/blinkid-verify

## 4001.0.1

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-verify-core@4001.0.1
  - @microblink/blinkid-verify-ux-manager@4001.0.1

## 4001.0.0

### Major Changes

- Changed `@microblink/blinkid-verify` to load `@microblink/blinkid-verify-core`, `@microblink/blinkid-verify-ux-manager`, and `@microblink/camera-manager` from installed packages instead of bundling them. Applications can now override compatible versions of these packages, and the SDK uses the overridden copy.

  **Breaking change:** `dist/blinkid-verify.js` now contains bare package imports and is no longer a standalone browser module. To migrate a direct browser import, import `@microblink/blinkid-verify` through a bundler, or define an import map for `@microblink/blinkid-verify-core`, `@microblink/blinkid-verify-ux-manager/core`, `@microblink/blinkid-verify-ux-manager/ui`, `@microblink/camera-manager/core`, `@microblink/camera-manager/ui`, and their transitive dependencies, including UI peers such as `solid-js`.

  **Breaking change:** Declared `@ark-ui/solid`, `@solid-primitives/keyed`, and `solid-js` as required peer dependencies. npm 7+ and pnpm with `autoInstallPeers` enabled install them automatically. Otherwise, install them explicitly:

  ```sh
  npm install @ark-ui/solid @solid-primitives/keyed solid-js
  ```

  `@microblink/blinkid-verify` pins `@microblink/blinkid-verify-core` and `@microblink/blinkid-verify-ux-manager` to the exact version released with it, and `@microblink/blinkid-verify-ux-manager` takes `@microblink/blinkid-verify-core` as a required peer dependency, which this exact Core satisfies. These packages are released together, so a normal install resolves a single `@microblink/blinkid-verify-core` that matches the resources in `dist/resources`. `@microblink/camera-manager` keeps a caret range and can be overridden on its own.

  To use a different Core or UX Manager version, override both `@microblink/blinkid-verify-core` and `@microblink/blinkid-verify-ux-manager` across the whole dependency tree to the same version, and deploy `dist/resources` from the resolved `@microblink/blinkid-verify-core` package. Set `resourcesLocation` to the parent URL of the deployed `resources/` directory, not to `resources/` itself, because the SDK loads `<resourcesLocation>/resources/<worker file>`. For files at `https://cdn.example.com/sdk/resources/`, use `https://cdn.example.com/sdk/`.

- Updated the generated Verify payload to schema `2.0.0`. Self-hosted Verify 4000.3.0 through 4000.6.0 rejects these payloads and must be upgraded to a release that accepts payload schema `2.0.0`. There is no SDK option to keep generating the older payload.
- Removed the `InputImageSource` type from the re-exported `@microblink/blinkid-verify-core` types, and changed the re-exported `BlinkIdVerifyCore` and `RemoteScanningSession` types. See the `@microblink/blinkid-verify-core` 4001.0.0 notes for migration.

### Minor Changes

- Added `addOnProgressCallback` so integrations can observe the live UI state and the remaining scanning-session and barcode-only timeouts.
- Added the `scanningSettings` option to `createBlinkIdVerify`, with `passportDataPageScanOnly` and `secondSideWithNoExtractableDataSkipped`. These restore control over passport and second-side capture that was dropped in `4000.0.0`, and use the same names as the equivalent BlinkID settings. Both default to `true`.

  ```ts
  const blinkIdVerify = await createBlinkIdVerify({
    licenseKey,
    scanningSettings: {
      // Require the second passport page on passport types that support one.
      passportDataPageScanOnly: false,
      // Capture the second side even when nothing can be extracted from it.
      secondSideWithNoExtractableDataSkipped: false,
    },
  });
  ```

### Patch Changes

- Updated the on-device document recognizer.
- Updated scanning sessions to process a few more frames before reporting `document-scanned`.
- Updated dependencies
  - @microblink/blinkid-verify-ux-manager@4001.0.0
  - @microblink/blinkid-verify-core@4001.0.0

## 4000.0.0

### Major Changes

- Replaced the BlinkID Verify capture pipeline with a v3 session, consent, and Verify API surface. This package covers `createBlinkIdVerify` only.
- Removed `addOnResultCallback` from the component returned by `createBlinkIdVerify`. Register `addOnCaptureCompletedCallback` and call `resolver.getCaptureResult()` when you need the capture payload.
- ```ts
  const blinkIdVerify = await createBlinkIdVerify({ licenseKey });
  blinkIdVerify.addOnCaptureCompletedCallback(async (resolver) => {
    const result = await resolver.getCaptureResult();
    console.log(result.typedPayload);
  });
  ```
- Replaced `scanningSettings` on `createBlinkIdVerify` with `configuration`. Field names and nesting are in the `@microblink/blinkid-verify-core` notes.
- `createBlinkIdVerify` returns one `BlinkIdVerifyComponent`. Optional `verifyApiBaseUrl` defaults to the page origin. Relative values resolve against the page URL, and trailing slashes are stripped on the main thread. The component always exposes `verifyOnScanningCompletion`, and the capture resolver always includes `getCaptureResult` and `verifyCaptureResult`. `blinkIdVerifyCore` is a `BlinkIdVerifyCore`.
- The SDK POSTs `{resolved}/api/v3/verify` with `Content-Type` only and `credentials` set to `"same-origin"`. It sends no API key and no `Authorization` header. The customer's server accepts that POST, forwards the multipart body unchanged (the `sdkMetadata` signature covers those bytes), and adds `Authorization`. `microblinkProxyUrl` is unchanged and is only ping and Baltazar. Submit requests time out after 20 seconds and are aborted by `reset()`, session deletion, and SDK termination.
- ```ts
  const blinkIdVerify = await createBlinkIdVerify({
    licenseKey,
    verifyApiBaseUrl: "https://example.com/verify-proxy",
  });

  blinkIdVerify.addOnCaptureCompletedCallback(async (resolver) => {
    const captureResult = await resolver.getCaptureResult();
    const verifyResult = await resolver.verifyCaptureResult();
    if (verifyResult.ok) {
      console.log(captureResult.typedPayload, verifyResult.result);
    }
  });

  blinkIdVerify.verifyOnScanningCompletion({
    onSuccess: async (_apiResult, resolver) => {
      const capture = await resolver.getCaptureResult();
      console.log(capture.typedPayload);
    },
    onError: async (error, resolver) => {
      console.error(error);
      const retry = await resolver.verifyCaptureResult();
      if (!retry.ok) {
        console.error(retry.error);
      }
    },
  });
  ```

- A failed automatic submit is not retried by the SDK. The error callback can call `resolver.verifyCaptureResult()` again while the scanning session is still alive. That call resolves with `{ ok: true, result }` or `{ ok: false, error }` and does not reject for API failures. A later resubmit is not delivered to the success callback.
- Added `uxManagerOptions` for headless UX behavior, including `consentUxConfig`. Added `BlinkIdVerifyConsentDeclinedError`. With `uxManagerOptions.consentUxConfig.consentMode` set to `"RequireConsent"`, declining the consent modal rejects `createBlinkIdVerify` after the SDK is terminated, and the camera stream is not started.
- ```ts
  try {
    await createBlinkIdVerify({
      licenseKey,
      uxManagerOptions: {
        consentUxConfig: {
          consentMode: "RequireConsent",
          consent: { userId: "user-123", durationDays: 30 },
        },
      },
    });
  } catch (error) {
    if (error instanceof BlinkIdVerifyConsentDeclinedError) {
      return;
    }
    throw error;
  }
  ```
- Changed `createBlinkIdVerify` so it no longer waits for `cameraManager.startCameraStream()`. The stream starts after the promise resolves, and a stream failure is logged with `console.warn` instead of rejecting creation. When consent is required, creation waits for the consent gate before resolving. `feedbackUiOptions.localizationStrings` are passed into that consent dialog.
- Updated dependencies
  - @microblink/camera-manager@8.1.0
  - @microblink/blinkid-verify-core@4000.0.0
  - @microblink/blinkid-verify-ux-manager@4000.0.0

## 3.21.1

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-verify-ux-manager@3.21.1
  - @microblink/blinkid-verify-core@3.21.1

## 3.21.0

### Minor Changes

- Update of internal dependencies in blinkid-verify-wasm

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-verify-core@3.21.0
  - @microblink/blinkid-verify-ux-manager@3.21.0

## 3.20.3

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-verify-ux-manager@3.20.3
  - @microblink/blinkid-verify-core@3.20.3

## 3.20.2

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-verify-core@3.20.2
  - @microblink/blinkid-verify-ux-manager@3.20.2

## 3.20.1

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-verify-ux-manager@3.20.1
  - @microblink/blinkid-verify-core@3.20.1

## 3.20.0

- Introducing BlinkID Verify web SDK, a capturing solution for perparing the perfect frames from a camera to be sent to the BlinkID verify API
