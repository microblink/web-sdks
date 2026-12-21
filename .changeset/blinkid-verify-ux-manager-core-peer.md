---
"@microblink/blinkid-verify-ux-manager": major
---

Changed `@microblink/blinkid-verify-core` from a dependency of `@microblink/blinkid-verify-ux-manager` to a required peer dependency with a caret range. The UX Manager now uses the Core that your application or `@microblink/blinkid-verify` installs, so an install resolves a single `@microblink/blinkid-verify-core`. Before, a newer patch of the UX Manager or Core could install a second Core, which caused type errors such as assigning `analytics` to `AnalyticService` and two separate Core instances at runtime.

**Breaking change:** `@microblink/blinkid-verify-core` is now a required peer dependency. npm 7+ and pnpm with `autoInstallPeers` enabled install it automatically. Otherwise, install it alongside the UX Manager:

```sh
npm install @microblink/blinkid-verify-ux-manager @microblink/blinkid-verify-core
```

Keep `@microblink/blinkid-verify-core` and `@microblink/blinkid-verify-ux-manager` on the same version. `@microblink/camera-manager` stays a regular dependency with a caret range.
