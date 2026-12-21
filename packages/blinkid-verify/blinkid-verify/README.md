# @microblink/blinkid-verify

The all-in-one BlinkID Verify browser SDK package. It provides a high-level, easy-to-use API for identity document scanning and recognition in web applications, with scanning, camera, and UI packages installed as dependencies.

<!-- microblink:bundle-size:start -->

## Bundle size

Production consumer bundle sizes for `@microblink/blinkid-verify`:

| Entrypoint | Minified | Gzip    |
| ---------- | -------- | ------- |
| `root`     | 2.55 kB  | 1.03 kB |

External packages and runtime assets such as workers, WASM, and models are excluded. Shared code is included in each entrypoint that loads it.

_Generated automatically. Do not edit manually._
<!-- microblink:bundle-size:end -->

## Overview

- Combines the BlinkID Verify engine, camera management, user experience (UX) management, and all required resources.
- Handles initialization, licensing, camera selection, scanning, and user feedback UI.
- Suitable for most use cases—just add your license key and start scanning.

## What's Included

- [`@microblink/blinkid-verify-core`](https://www.npmjs.com/package/@microblink/blinkid-verify-core): Core scanning engine and low-level API.
- [`@microblink/blinkid-verify-ux-manager`](https://www.npmjs.com/package/@microblink/blinkid-verify-ux-manager): User experience and feedback UI.
- [`@microblink/camera-manager`](https://www.npmjs.com/package/@microblink/camera-manager): Camera selection and video stream management.

## Installation

Install from npm using your preferred package manager:

```sh
npm install @microblink/blinkid-verify
# or
yarn add @microblink/blinkid-verify
# or
pnpm add @microblink/blinkid-verify
```

The package declares its UI dependencies as required peers. npm 7+ and pnpm with
`autoInstallPeers` enabled install them automatically. If your package manager
does not install peers automatically, install them explicitly:

```sh
npm install @ark-ui/solid @solid-primitives/keyed solid-js
```

## Dependency updates and browser imports

`@microblink/blinkid-verify-core`, `@microblink/blinkid-verify-ux-manager`, and
`@microblink/camera-manager` load from your installed dependencies, so your
package manager's overrides apply to the SDK. An override applies to the whole
dependency tree, so the SDK and its UX Manager share the selected copy.

`@microblink/camera-manager` uses a caret range, and you can override it on its
own with any compatible version:

```json
{
  "overrides": {
    "@microblink/camera-manager": "<compatible version>"
  }
}
```

npm reads `overrides` from your `package.json`. Use `resolutions` with Yarn, and
`overrides` in `pnpm-workspace.yaml` with pnpm.

`@microblink/blinkid-verify`, `@microblink/blinkid-verify-core`, and
`@microblink/blinkid-verify-ux-manager` are released together with the same
version. This package pins Core and UX Manager exactly, and UX Manager takes
Core as a required peer dependency, which this exact Core satisfies. A normal
install resolves a single `@microblink/blinkid-verify-core`, and it matches the
worker, Wasm, and resource files in `dist/resources`.

To use a different Core or UX Manager version, override both packages across the
whole dependency tree to the same version:

```json
{
  "overrides": {
    "@microblink/blinkid-verify-core": "<version>",
    "@microblink/blinkid-verify-ux-manager": "<same version>"
  }
}
```

Then deploy the `dist/resources` directory from the resolved
`@microblink/blinkid-verify-core` package instead of this package's. Resources
from a different Core version are not compatible with the overridden Core.

Set `resourcesLocation` to the parent URL of the deployed `resources/`
directory, not to `resources/` itself. The SDK loads
`<resourcesLocation>/resources/<worker file>`, so for files deployed at
`https://cdn.example.com/sdk/resources/`, use `https://cdn.example.com/sdk/`.
Keep the trailing `/` so the URL resolves as a directory.

**Breaking change:** `dist/blinkid-verify.js` is no longer a standalone browser module.
It imports the SDK packages listed above, including Camera Manager's `/core` and
`/ui` entries. These packages also import their own dependencies.

To migrate a direct browser import, import `@microblink/blinkid-verify` through a
bundler. If you keep a direct browser import, define an import map before the
module script. Map each SDK entry and its transitive dependencies, including UI
peers such as `solid-js`, to browser-compatible ES modules. A URL for
`dist/blinkid-verify.js` alone is not sufficient.

## Usage

A minimal example:

```js
import { createBlinkIdVerify } from "@microblink/blinkid-verify";

const blinkidVerify = await createBlinkIdVerify({
  licenseKey: import.meta.env.VITE_LICENCE_KEY,
});

const removeOnProgress = blinkidVerify.addOnProgressCallback((progress) => {
  console.log(progress.uiStateKey);
  console.log(progress.scan.remainingMs);
  console.log(progress.barcodeOnly.remainingMs);
});

// Later, to stop receiving updates:
removeOnProgress();
```

For more advanced usage or integration with your own UI, see the example apps and the documentation for the underlying packages.

## Documentation

Full documentation, API reference, and integration guides are available at [docs.microblink.com](https://docs.microblink.com).

## Example Apps

Explore example applications in the repository under `apps/examples`:

- `apps/examples/blinkid-verify/blinkid-verify-simple` for a minimal integration.
- `apps/examples/blinkid-verify/blinkid-verify-advanced-setup` for advanced low-level setup and customization.

## Hosting Requirements

- Serve the `public/resources` directory as-is; it contains all required Wasm, worker, and resource files.
- Must be served in a [secure context](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts).
- For multithreaded builds, your site must be [cross-origin isolated](https://web.dev/articles/why-coop-coep):

  ```http
  Cross-Origin-Embedder-Policy: require-corp
  Cross-Origin-Opener-Policy: same-origin
  ```

## License Key

A valid license key is required. Request a free trial at [Microblink Developer Hub](https://developer.microblink.com/register).

## Development

To build the package locally:

1. Install dependencies in the monorepo root:

   ```sh
   pnpm install
   ```

2. Build the package:

   ```sh
   pnpm build
   ```

The output files will be available in the `dist/`, `types/`, and `public/resources/` directories.

## Browser Support

BlinkID Verify supports camera-based scanning in these browser versions and newer:

- Chrome / Chromium 96 (desktop and Android)
- Edge 96
- Opera 84
- Firefox 132 (desktop)
- Safari 16.4 (macOS)
- iOS Safari 16.4

The SDK must run in a
[secure context](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts)
because browsers only expose camera APIs such as `getUserMedia()` on HTTPS or
localhost.

### WebAssembly runtime

The SDK ships four Wasm build variants (`simd`, `simd-threads`, `simd-relaxed`,
and `simd-relaxed-threads`). The runtime selects the best supported variant
automatically: relaxed SIMD variants are preferred when the browser supports
relaxed SIMD, and threaded variants are preferred when the browser supports
Wasm threads.

#### `simd`

Requires the Emscripten-generated Wasm feature set used by the SDK plus
[fixed-width SIMD](https://web-platform-dx.github.io/web-features-explorer/features/wasm-simd/).

#### `simd-threads`

Requires all `simd` features plus
[Wasm threads and atomics](https://caniuse.com/wasm-threads). Multithreaded Wasm
also requires cross-origin isolation headers
(`Cross-Origin-Opener-Policy: same-origin` and
`Cross-Origin-Embedder-Policy: require-corp`).

Safari is excluded from threaded variants even when it reports Wasm thread
support. Emscripten threaded builds use pthreads that spawn workers
from inside a worker, and Safari historically lacked reliable nested worker
support when Wasm threads shipped in Safari 16. There are also known Safari
issues with shared memory in Emscripten pthread builds
([emscripten-core/emscripten#19374](https://github.com/emscripten-core/emscripten/issues/19374)).
For these reasons the runtime falls back to a single-threaded variant on Safari
instead of loading `simd-threads` or `simd-relaxed-threads`.

#### `simd-relaxed` and `simd-relaxed-threads`

Require all `simd` (or `simd-threads`) features plus
[relaxed SIMD](https://webassembly.org/features/). Relaxed SIMD instructions
let the engine pick the fastest hardware implementation for a subset of vector
operations. Browsers without relaxed SIMD support fall back to `simd` or
`simd-threads`.

### Firefox for Android

Firefox for Android is not supported for camera-based scanning. The SDK uses
`@microblink/camera-manager`, and Firefox Android can hide video input devices
from `navigator.mediaDevices.enumerateDevices()` before an active camera
capture. This makes camera device discovery and permission handling unreliable.
Mozilla tracks this behavior as intentional and resolved it as `WONTFIX` because
exposing device information before camera access has fingerprinting
implications:
[Bugzilla 1611998](https://bugzilla.mozilla.org/show_bug.cgi?id=1611998).
