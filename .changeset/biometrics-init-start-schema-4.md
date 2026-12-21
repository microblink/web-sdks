---
"@microblink/biometrics-worker": patch
"@microblink/biometrics-core": patch
---

Updated the `ping.sdk.init.start` analytics event to schema version `4.0.0`. Its `platformDetails` now always reports the Wasm variant and no longer marks the build as `lightweight`.
