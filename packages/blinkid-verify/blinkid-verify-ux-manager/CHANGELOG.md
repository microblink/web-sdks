# @microblink/blinkid-verify-ux-manager

## 4001.0.1

## 4001.0.0

### Major Changes

- Changed `@microblink/blinkid-verify-core` from a dependency of `@microblink/blinkid-verify-ux-manager` to a required peer dependency with a caret range. The UX Manager now uses the Core that your application or `@microblink/blinkid-verify` installs, so an install resolves a single `@microblink/blinkid-verify-core`. Before, a newer patch of the UX Manager or Core could install a second Core, which caused type errors such as assigning `analytics` to `AnalyticService` and two separate Core instances at runtime.

  **Breaking change:** `@microblink/blinkid-verify-core` is now a required peer dependency. npm 7+ and pnpm with `autoInstallPeers` enabled install it automatically. Otherwise, install it alongside the UX Manager:

  ```sh
  npm install @microblink/blinkid-verify-ux-manager @microblink/blinkid-verify-core
  ```

  Keep `@microblink/blinkid-verify-core` and `@microblink/blinkid-verify-ux-manager` on the same version. `@microblink/camera-manager` stays a regular dependency with a caret range.

- Updated `verifyOnScanningCompletion` and `CaptureResultResolver.verifyCaptureResult` to submit the Verify payload in schema `2.0.0`. Self-hosted Verify 4000.3.0 through 4000.6.0 rejects these payloads and must be upgraded to a release that accepts payload schema `2.0.0`. There is no SDK option to keep generating the older payload.

### Minor Changes

- Added `addOnProgressCallback` so integrations can observe the live UI state and the remaining scanning-session and barcode-only timeouts.

### Patch Changes

- Removed `solid-zustand` from the optional peer dependencies of `@microblink/blinkid-verify-ux-manager`. The `@microblink/blinkid-verify-ux-manager/ui` entrypoint now bundles it, so applications that use the UI no longer install `solid-zustand` and keep their own `zustand` version. Added `zustand` as a regular dependency.
- Updated dependencies
  - @microblink/blinkid-verify-core@4001.0.0

## 4000.0.0

### Major Changes

- Replaced the BlinkID Verify capture pipeline with a v3 session, consent, and Verify API surface.
- Removed `addOnResultCallback` and `getSessionResult()`. Register `addOnCaptureCompletedCallback` and call `resolver.getCaptureResult()`. `resolver.verifyCaptureResult()` posts the capture when you submit it yourself. Neither method runs until you call it. If `verifyOnScanningCompletion` is also registered, keep the session alive until its success or error callback finishes.
- ```ts
  const cleanup = manager.addOnCaptureCompletedCallback(async (resolver) => {
    const result = await resolver.getCaptureResult();
    console.log(result.typedPayload);
  });
  ```
- `createBlinkIdVerifyUxManager` takes a `RemoteScanningSession`. That session always includes `submitResult` and `prepareVerifyRequest`. Omitting `consentUxConfig` still returns a `BlinkIdVerifyUxManager` and defaults to `{ consentMode: "NoConsentUI" }`. `"ProvideExternalConsent"` stores a full `Consent` before capture. `"RequireConsent"` returns a `BlinkIdVerifyConsentGate` instead of a manager: call `consentUiResponse`, which returns the manager on accept and `undefined` on decline. `RequireConsent.consent` is a `ConsentUiInput` (`userId`, `durationDays`, and optional `customerContext`). Call `destroy()` to abandon the gate before acceptance.
- ```ts
  const created = await createBlinkIdVerifyUxManager(
    cameraManager,
    scanningSession,
    {
      consentUxConfig: {
        consentMode: "RequireConsent",
        consent: { userId: "user-123", durationDays: 30 },
      },
    }
  );
  if (!(created instanceof BlinkIdVerifyConsentGate)) {
    return;
  }
  const manager = await created.consentUiResponse(
    cameraManagerComponent,
    localizationStrings
  );
  if (!manager) {
    return;
  }
  ```
- Added `verifyOnScanningCompletion({ onSuccess, onError })`. It is always available, and the capture resolver always includes `verifyCaptureResult`. Submit uses the `verifyApiBaseUrl` passed to `loadBlinkIdVerifyCore`. Omitted means the page origin. The SDK POSTs `{resolved}/api/v3/verify` with `Content-Type` only and `credentials` set to `"same-origin"`. It sends no API key and no `Authorization` header. Submit requests time out after 20 seconds and are aborted by `reset()`, session deletion, and SDK termination. `onSuccess` receives `VerifyApiResult` and the capture resolver. `onError` receives `VerifyApiError` and the same resolver. API failures are not reported as `result_retrieval_failed`. This method does not retry. Call `resolver.verifyCaptureResult()` again from `onError` to resubmit that capture while the scanning session is still alive. That call resolves with `{ ok: true, result }` or `{ ok: false, error }` and does not reject for API failures. A later resubmit is not delivered to `onSuccess`.
- ```ts
  const manager = await createBlinkIdVerifyUxManager(
    cameraManager,
    scanningSession,
    {
      consentUxConfig: { consentMode: "NoConsentUI" },
    }
  );
  manager.verifyOnScanningCompletion({
    onSuccess: (apiResult) => {
      console.log(apiResult);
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
- Added `SCREEN_DETECTED` to `BlinkIdVerifyUiStateKey`. It uses the new `feedback_messages.screen_detected` string (`Move the document to a plain background`). Localization key names in this release are otherwise unchanged.
- Added separate `/core` and `/ui` entrypoints. The `solid-js`, `@ark-ui/solid`, `solid-zustand`, and `@solid-primitives/keyed` UI peers are no longer installed automatically, and each entrypoint publishes one rolled-up declaration file. Install the UI peer dependencies when you use the root or `/ui` entrypoint. Consumers that do not need the provided UI can migrate from the root entrypoint to `/core` without installing them.
- Removed the unimplemented `preserveSdkInstance` option from `FeedbackUiOptions`.

### Other Changes

- Updated English localization strings.
  - Added:
    - `feedback_messages.screen_detected`: "Move the document to a plain background"
  - Updated:
    - `feedback_messages.blur_detected` from "Keep document and phone still" to "Keep the document and phone still"
    - `feedback_messages.camera_angle_too_steep` from "Keep document parallel to phone" to "Keep the document parallel to the phone"
    - `feedback_messages.face_photo_not_fully_visible` from "Keep face photo fully visible" to "Keep the face photo fully visible"
    - `feedback_messages.glare_detected` from "Tilt or move document to remove reflection" to "Tilt or move the document to remove reflection"
    - `feedback_messages.keep_document_parallel` from "Keep document parallel with screen" to "Keep the document parallel to the screen"
    - `feedback_messages.keep_document_still` from "Keep document and device still" to "Keep still"
    - `timeout_modal.cancel_btn` from "Cancel" to "Cancel Scanning"
    - `timeout_modal.details` from "Unable to read the document. Please try again." to "Make sure the document is well lit, fully visible, and free of glare."
    - `timeout_modal.title` from "Scan unsuccessful" to "Unable to read the document"
  - Removed: none
- Fixed an issue where frame processing wouldn't stop if `showTimeoutModal` was configured to `false`.
- Added a glare warning when the flashlight is turned on.
- Improved keyboard focus visibility for controls shown over light and dark backgrounds.
- Fixed feedback UI localization merging so partial user string overrides preserve the default nested localized values instead of replacing whole sections.
- Fixed UX manager creation failing when `screen.orientation` is unavailable (e.g. iOS Safari and some WebViews). Device orientation analytics use a guarded subscription with a legacy fallback and log a warning when reporting is unavailable.
- Upgraded to TypeScript 7.

- Updated dependencies
  - @microblink/camera-manager@8.1.0
  - @microblink/blinkid-verify-core@4000.0.0

## 3.21.0

### Minor Changes

- Update of internal dependencies in blinkid-verify-wasm

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-verify-core@3.21.0

## 3.20.3

### Patch changes

- Refines English onboarding and feedback strings (for example clearer “a document” wording) and adjusts Arabic locale strings for the same flows.

## 3.20.2

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-verify-core@3.20.2

## 3.20.1

### Patch Changes

- Version bump for consistency with other packages
- Added analytical event logging for when the "Document Not Supported" alert modal is displayed in the feedback UI

## 3.20.0

- Introducing BlinkID Verify web SDK, a capturing solution for perparing the perfect frames from a camera to be sent to the BlinkID verify API
