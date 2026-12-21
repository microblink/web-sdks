[**@microblink/blinkid-verify-core**](../README.md)

***

[@microblink/blinkid-verify-core](../README.md) / RemoteScanningSession

# Interface: RemoteScanningSession

Scanning session returned by [loadBlinkIdVerifyCore](../functions/loadBlinkIdVerifyCore.md).

Includes `submitResult`, `prepareVerifyRequest`, and [RemoteScanningSession.setCameraSource](#setcamerasource).

## Methods

### allowBarcodeStep()

> **allowBarcodeStep**(): `Promise`\<`void`\>

Allows barcode scanning to continue when the barcode was unreadable.

#### Returns

`Promise`\<`void`\>

***

### delete()

> **delete**(): `Promise`\<`void`\>

Releases the scanning session.

#### Returns

`Promise`\<`void`\>

***

### getResult()

> **getResult**(`consent?`, `resultDataMode?`): `Promise`\<[`SessionResult`](../type-aliases/SessionResult.md)\>

Generates the session result.

#### Parameters

##### consent?

[`Consent`](../type-aliases/Consent.md)

Consent included in the generated payload.

##### resultDataMode?

[`ResultDataMode`](../type-aliases/ResultDataMode.md)

Controls whether typed payload data is included.

#### Returns

`Promise`\<[`SessionResult`](../type-aliases/SessionResult.md)\>

The generated session result.

***

### getSessionId()

> **getSessionId**(): `Promise`\<`string`\>

Returns the session ID required by the BlinkID Verify Cloud API.

#### Returns

`Promise`\<`string`\>

The session ID.

***

### getSettings()

> **getSettings**(): `Promise`\<`Partial`\<\{ `configuration`: [`DocumentVerificationConfiguration`](../type-aliases/DocumentVerificationConfiguration.md); `scanningSettings`: [`ScanningSettings`](../type-aliases/ScanningSettings.md); `traceId`: `string`; \}\>\>

Returns the session settings.

#### Returns

`Promise`\<`Partial`\<\{ `configuration`: [`DocumentVerificationConfiguration`](../type-aliases/DocumentVerificationConfiguration.md); `scanningSettings`: [`ScanningSettings`](../type-aliases/ScanningSettings.md); `traceId`: `string`; \}\>\>

The session settings.

***

### isDeleted()

> **isDeleted**(): `Promise`\<`boolean`\>

Reports whether the Wasm session has been released.

#### Returns

`Promise`\<`boolean`\>

Whether the session has been deleted.

***

### ping()

> **ping**(`ping`): `Promise`\<`void`\>

Queues a pinglet for this session.

#### Parameters

##### ping

[`Ping`](../type-aliases/Ping.md)

Pinglet to report.

#### Returns

`Promise`\<`void`\>

***

### prepareVerifyRequest()

> **prepareVerifyRequest**(`consent?`): `Promise`\<[`PreparedVerifyRequest`](../type-aliases/PreparedVerifyRequest.md)\>

Assembles a Verify request from the captured session.

#### Parameters

##### consent?

[`Consent`](../type-aliases/Consent.md)

Consent included in the generated payload.

#### Returns

`Promise`\<[`PreparedVerifyRequest`](../type-aliases/PreparedVerifyRequest.md)\>

The prepared Verify request.

***

### process()

> **process**(`image`): `Promise`\<[`ProcessResultWithBuffer`](../type-aliases/ProcessResultWithBuffer.md)\>

Processes one camera frame.

The frame is transferred to the worker, so `image.data` is detached after the call.

#### Parameters

##### image

`ImageData`

Frame to process.

#### Returns

`Promise`\<[`ProcessResultWithBuffer`](../type-aliases/ProcessResultWithBuffer.md)\>

The document process result, including the transferred frame buffer. Rejects when
  [RemoteScanningSession.setCameraSource](#setcamerasource) has not been called yet.

***

### reset()

> **reset**(): `Promise`\<`void`\>

Resets the scanning session.

#### Returns

`Promise`\<`void`\>

***

### sendPinglets()

> **sendPinglets**(): `Promise`\<`void`\>

Sends queued pinglets.

#### Returns

`Promise`\<`void`\>

***

### setCameraSource()

> **setCameraSource**(`videoElement`, `track`): `void`

Attaches the live camera element and track to the session.

Call it before the first [RemoteScanningSession.process](#process) call and again whenever the camera changes. Pass
`undefined` for both arguments when no live camera is attached.

#### Parameters

##### videoElement

`HTMLVideoElement` \| `undefined`

Live camera element, or `undefined` without a live camera.

##### track

`MediaStreamTrack` \| `undefined`

Live camera track, or `undefined` without a live camera.

#### Returns

`void`

***

### showDemoOverlay()

> **showDemoOverlay**(): `Promise`\<`boolean`\>

Reports whether the demo overlay is shown.

#### Returns

`Promise`\<`boolean`\>

Whether the demo overlay is shown.

***

### showProductionOverlay()

> **showProductionOverlay**(): `Promise`\<`boolean`\>

Reports whether the production overlay is shown.

#### Returns

`Promise`\<`boolean`\>

Whether the production overlay is shown.

***

### submitResult()

> **submitResult**(`consent?`): `Promise`\<[`VerifyApiDocumentVerificationResponse`](VerifyApiDocumentVerificationResponse.md)\>

Submits the captured session to the Verify API.

#### Parameters

##### consent?

[`Consent`](../type-aliases/Consent.md)

Consent included in the generated payload.

#### Returns

`Promise`\<[`VerifyApiDocumentVerificationResponse`](VerifyApiDocumentVerificationResponse.md)\>

The Verify API result.
