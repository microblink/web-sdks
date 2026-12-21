# @microblink/blinkid-verify-worker

## 4001.0.1

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-verify-wasm@4001.0.1

## 4001.0.0

### Patch Changes

- Updated the `ping.sdk.init.start` analytics event to schema version `4.0.0`. Its `platformDetails` now always reports the Wasm variant and no longer marks the build as `lightweight`.
- Updated dependencies
  - @microblink/blinkid-verify-wasm@4001.0.0

## 4000.0.0

### Major Changes

- Changed `getResult` so it returns a v3 `BlinkIdVerifySessionResult`. Sessions always expose `prepareVerifyRequest` and `submitResult`.

### Other Changes

- Sped up BlinkID Verify initialization by compiling WebAssembly while it downloads. Resources served without the `application/wasm` content type or environments without streaming compilation continue to use buffered compilation.

- Updated dependencies
  - @microblink/analytics@2.1.0
  - @microblink/blinkid-verify-wasm@4000.0.0

## 3.21.1

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-verify-wasm@3.21.1

## 3.21.0

### Minor Changes

- Update of internal dependencies in blinkid-verify-wasm

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-verify-wasm@3.21.0

## 3.20.3

### Patch Changes

- Updated dependencies
  - @microblink/blinkid-verify-wasm@3.20.3
  - @microblink/worker-common@1.0.4

## 3.20.2

### Patch Changes

- Updated dependencies
  - @microblink/analytics@2.0.1
  - @microblink/blinkid-verify-wasm@3.20.2

## 3.20.1

### Patch Changes

- Bumped tracked schema version for the `ping.sdk.init.start`
- Updated dependencies
  - @microblink/analytics@2.0.0
  - @microblink/blinkid-verify-wasm@3.20.1

## 3.20.0

- Introducing BlinkID Verify web SDK, a capturing solution for perparing the perfect frames from a camera to be sent to the BlinkID verify API
