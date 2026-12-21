[**@microblink/blinkid-verify-wasm**](../README.md)

***

[@microblink/blinkid-verify-wasm](../README.md) / ScanningStatus

# Type Alias: ScanningStatus

> **ScanningStatus** = `"scanning-first"` \| `"scanned-first"` \| `"scanning-second"` \| `"scanned-second"` \| `"scanning-barcode"` \| `"document-scanned"` \| `"cancelled"`

Defines the progression of the scanning state machine. This status determines the instructions and visual cues
displayed to the user throughout the multi-step scanning sequence.

`document-scanned` can be reported a few frames after capture finishes. Until then, those frames report the last
in-progress status, so keep sending frames.
