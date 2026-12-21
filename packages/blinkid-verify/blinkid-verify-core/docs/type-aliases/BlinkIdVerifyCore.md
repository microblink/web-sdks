[**@microblink/blinkid-verify-core**](../README.md)

***

[@microblink/blinkid-verify-core](../README.md) / BlinkIdVerifyCore

# Type Alias: BlinkIdVerifyCore

> **BlinkIdVerifyCore** = `Simplify`\<`Pick`\<`RemoteWorker`, `"initBlinkIdVerify"` \| `"reportPinglet"` \| `"sendPinglets"` \| `"terminate"`\> & `object`\>

BlinkID Verify core.

[BlinkIdVerifyCore.createScanningSession](../functions/loadBlinkIdVerifyCore.md#loadblinkidverifycore) returns a session that always has `submitResult`,
`prepareVerifyRequest`, and `setCameraSource`.
