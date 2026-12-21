---
"@microblink/blinkcard-ux-manager": major
---

Changed `@microblink/blinkcard-core` from a dependency of `@microblink/blinkcard-ux-manager` to a required peer dependency with a caret range. The UX Manager now uses the Core that your application or `@microblink/blinkcard` installs, so an install resolves a single `@microblink/blinkcard-core`. Before, a newer patch of the UX Manager or Core could install a second Core, which caused type errors such as assigning `analytics` to `AnalyticService` and two separate Core instances at runtime.

**Breaking change:** `@microblink/blinkcard-core` is now a required peer dependency. npm 7+ and pnpm with `autoInstallPeers` enabled install it automatically. Otherwise, install it alongside the UX Manager:

```sh
npm install @microblink/blinkcard-ux-manager @microblink/blinkcard-core
```

Keep `@microblink/blinkcard-core` and `@microblink/blinkcard-ux-manager` on the same version. `@microblink/camera-manager` stays a regular dependency with a caret range.
