---
"@microblink/blinkcard-core": patch
---

Fixed `loadBlinkCardCore` leaking a running worker and its Wasm memory when initialization fails. Calling `terminate()` on a core instance now always stops its worker, even when the worker is unresponsive, and pending calls, including scanning session calls such as `process()` and `getResult()`, reject instead of hanging when the worker crashes.
