[**@microblink/blinkid-core**](../README.md)

***

[@microblink/blinkid-core](../README.md) / PresetScanningSettings

# Type Alias: PresetScanningSettings

> **PresetScanningSettings** = `OverrideProperties`\<[`ScanningSettings`](ScanningSettings.md), \{ `documentCaptureModule`: `SetOptional`\<[`DocumentCaptureModuleSettings`](DocumentCaptureModuleSettings.md), `"inputImageMargin"` \| `"imageWithBlurRejected"` \| `"imageWithGlareRejected"` \| `"imageWithHandOcclusionRejected"`\> \| `null`; `vizModule`: `SetOptional`\<[`VizModuleSettings`](VizModuleSettings.md), `"resultAggregationEnabled"`\> \| `null`; \}\>

Scanning settings as the presets build them. As in Core Identity, the fields the SDK resolves when the session starts
are `undefined` unless the preset sets them, and modules a preset doesn't use are `null`.
