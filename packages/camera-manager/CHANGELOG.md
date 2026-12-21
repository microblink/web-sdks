# @microblink/camera-manager

## 8.3.0

### Minor Changes

- Improved camera auto-selection to prefer real cameras over virtual ones, configurable with `setDemotedCameraNamePatterns`.

### Patch Changes

- Removed `solid-zustand` from the optional peer dependencies of `@microblink/camera-manager`. The `@microblink/camera-manager/ui` entrypoint now bundles it, so applications that use the UI no longer install `solid-zustand` and keep their own `zustand` version. `zustand` stays a regular dependency.
- Fixed frame capture getting stuck after a failed frame: the WebGL2 frame processor now logs a warning and allocates a new buffer when the previous one was not returned, instead of throwing "Buffer is detached!" on every following frame, so retrying the scan recovers.

## 8.2.1

### Patch Changes

- Fixed cropped frame extraction in 2D mode to return the requested source region without scaling or added black borders.
- Fixed front camera capture failing when the selected camera can't start, such as an inactive virtual camera. The next available camera is now used instead.

## 8.2.0

### Minor Changes

- Improved capture lifecycle hooks.

## 8.1.0

### Minor Changes

- Added a shared `excludedCameraNamePatterns` setting and `CameraManager.setExcludedCameraNamePatterns()` for case-insensitive camera name filtering. Desk View cameras were excluded by default through the exported `defaultExcludedCameraPatterns` preset.

### Patch Changes

- Updated declaration bundles
- Added a glare warning when the flashlight is turned on

## 8.0.1

### Patch Changes

- Fixes camera error recovery actions so Retry and Cancel work correctly in `CameraErrorModal`.

## 8.0.0

### Major Changes

- Adds separate `/core` and `/ui` entrypoints. The `solid-js`, `@ark-ui/solid`, `solid-zustand`, and
  `@solid-primitives/keyed` UI peers are no longer installed automatically, and each entrypoint publishes one rolled-up
  declaration file.
- Install the UI peer dependencies when you use the root or `/ui` entrypoint. Consumers that do not need the provided UI can migrate from the root entrypoint to `/core` without installing them.

### Minor Changes

- Adds the `showCameraSelector` UI option and documents the supported Camera Manager customization seams.

### Patch Changes

- Updated package dependencies.
- Improves keyboard focus visibility for controls shown over light and dark backgrounds.
- Upgrade to TypeScript 7

## 7.3.5

### Patch Changes

- Fixes the camera preview remaining black on Safari 27 and iOS 27 even though scanning still succeeds. This mitigates Apple's Safari 27 bug.

## 7.3.4

### Patch Changes

- Update dependencies

## 7.3.3

### Patch Changes

- Updates internal state cloning to use a browser-compatible fallback when `structuredClone` is unavailable. This keeps `CameraManager` store resets, media mocks, localization initialization, and UI ref state initialization working across supported browser baselines.

## 7.3.2

### Patch Changes

- Updated dependencies

## 7.3.1

### Patch Changes

- Added `addErrorCallback(...)` so consumers can observe frame-loop failures from `CameraManager`.
- Reattaches returned `ArrayBufferView` buffers before throwing when a frame callback returns a view instead of the underlying `ArrayBuffer`, avoiding detached-buffer fallout in subsequent captures.

## 7.3.0

### Minor Changes

- Renames the capture-dialog locale key from `scan_document` to `dialog_title` for clarity and consistency.
- To migrate, update custom translation files: replace the key `scan_document` with `dialog_title`. The string value can remain the same (e.g. "Scan document" or your translated text).
- Adds an option to configure the `z-index` of the `camera-manager` UI when no target element is provided.

### Patch Changes

- Refactors `CameraErrorModal` to use the updated `AlertModal` API from `shared-components`. No visual changes.
- Prevents starting camera playback or frame capture while the document is hidden, and resumes queued playback/capture requests when the tab becomes visible again.
- Prevents double-tap zooming on UI elements on mobile browsers.

## 7.2.7

### Patch Changes

- Updated the camera picking logic
- Improved error handling on the `Camera` class

## 7.2.6

### Patch Changes

- Implemented a mechanism for observing the camera permission state, available on the `cameraPermission` property on the `CameraManagerStore`
- Added `videoResolution` and `extractionArea` properties on `CameraManagerStore`
- Added a generic error dialog for camera errors that might not be a permission error.
- Added translation files for 33 new languages (see [README.md](README.md#provided-translations))
- Update dependencies

## 7.2.5

### Patch Changes

- Fixed types

## 7.2.4

### Patch Changes

- Reduced the default resolution to `1080p`
- Preferred camera resolution can now be set through `CameraManager` constructor

### Bug Fixes

- Fixed issue with some iPhonePro devices where rotating device would not report correct clientWidth/clientHeight on callback.

## 7.2.3

### Patch Changes

- Add camera error modal visibility control
  - Introduced `showCameraErrorModal` property in `CameraUiStore` to manage the visibility of the camera error modal.
  - Updated `CaptureScreen` component to conditionally render `CameraErrorModal` based on the new property.

## 7.2.2

### Patch Changes

- Improved documentation

## 7.2.1

### Patch Changes

- Fixed an issue where the camera failed to start on certain Windows desktop devices.

## 7.2.0

### Minor Changes

- Enhanced customization capabilities with additional modification options.
- Added `showTorchButton` and `showCloseButton` properties to `CameraManagerUiOptions` for improved UI control.
- Added part attribute `camera-select-part` to the camera select element to enable external styling.
- Added part attribute `video-element-part` to the video element to enable external styling.

## 7.1.0

### Minor Changes

## 7.0.1

### Patch Changes

- Bump package version
