---
"@microblink/biometrics-core": patch
"@microblink/biometrics": patch
---

Fixed a case where the capture metadata was left out of the result when the worker answered slowly. A warning is now logged when the metadata is incomplete.
