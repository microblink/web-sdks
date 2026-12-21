---
"@microblink/blinkid-verify-ux-manager": patch
---

Removed `solid-zustand` from the optional peer dependencies of `@microblink/blinkid-verify-ux-manager`. The `@microblink/blinkid-verify-ux-manager/ui` entrypoint now bundles it, so applications that use the UI no longer install `solid-zustand` and keep their own `zustand` version. Added `zustand` as a regular dependency.
