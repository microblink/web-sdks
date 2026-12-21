---
"@microblink/blinkid-verify": major
---

Changed `@microblink/blinkid-verify` to load `@microblink/blinkid-verify-core`, `@microblink/blinkid-verify-ux-manager`, and `@microblink/camera-manager` from installed packages instead of bundling them. Applications can now override compatible versions of these packages, and the SDK uses the overridden copy.

**Breaking change:** `dist/blinkid-verify.js` now contains bare package imports and is no longer a standalone browser module. To migrate a direct browser import, import `@microblink/blinkid-verify` through a bundler, or define an import map for `@microblink/blinkid-verify-core`, `@microblink/blinkid-verify-ux-manager/core`, `@microblink/blinkid-verify-ux-manager/ui`, `@microblink/camera-manager/core`, `@microblink/camera-manager/ui`, and their transitive dependencies, including UI peers such as `solid-js`.

**Breaking change:** Declared `@ark-ui/solid`, `@solid-primitives/keyed`, and `solid-js` as required peer dependencies. npm 7+ and pnpm with `autoInstallPeers` enabled install them automatically. Otherwise, install them explicitly:

```sh
npm install @ark-ui/solid @solid-primitives/keyed solid-js
```

`@microblink/blinkid-verify` pins `@microblink/blinkid-verify-core` and `@microblink/blinkid-verify-ux-manager` to the exact version released with it, and `@microblink/blinkid-verify-ux-manager` takes `@microblink/blinkid-verify-core` as a required peer dependency, which this exact Core satisfies. These packages are released together, so a normal install resolves a single `@microblink/blinkid-verify-core` that matches the resources in `dist/resources`. `@microblink/camera-manager` keeps a caret range and can be overridden on its own.

To use a different Core or UX Manager version, override both `@microblink/blinkid-verify-core` and `@microblink/blinkid-verify-ux-manager` across the whole dependency tree to the same version, and deploy `dist/resources` from the resolved `@microblink/blinkid-verify-core` package. Set `resourcesLocation` to the parent URL of the deployed `resources/` directory, not to `resources/` itself, because the SDK loads `<resourcesLocation>/resources/<worker file>`. For files at `https://cdn.example.com/sdk/resources/`, use `https://cdn.example.com/sdk/`.
