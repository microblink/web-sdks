[**@microblink/blinkid-verify-ux-manager**](../../README.md)

***

[@microblink/blinkid-verify-ux-manager](../../README.md) / [index](../README.md) / BlinkIdVerifyProgress

# Type Alias: BlinkIdVerifyProgress

> **BlinkIdVerifyProgress** = `object`

Live BlinkID Verify progress snapshot emitted from the UX manager RAF loop.

Timer fields observe the existing scanning-session and barcode-only timeouts. They do not add BlinkID's inactivity,
per-side, or partially supported barcode timers.

## Properties

### barcodeOnly

> **barcodeOnly**: [`BlinkIdVerifyProgressTimerState`](BlinkIdVerifyProgressTimerState.md)

Remaining state for the barcode-only timeout that starts on `FLIP_CARD`.

***

### mappedUiStateKey

> **mappedUiStateKey**: [`BlinkIdVerifyUiStateKey`](BlinkIdVerifyUiStateKey.md)

Latest raw mapped BlinkID Verify UI key.

***

### playbackState

> **playbackState**: `"idle"` \| `"playback"` \| `"capturing"`

Current camera playback state that starts and clears the scanning-session timeout.

***

### scan

> **scan**: [`BlinkIdVerifyProgressTimerState`](BlinkIdVerifyProgressTimerState.md)

Remaining state for the scanning-session timeout.

***

### uiStateKey

> **uiStateKey**: [`BlinkIdVerifyUiStateKey`](BlinkIdVerifyUiStateKey.md)

Currently stabilized BlinkID Verify UI state key.
