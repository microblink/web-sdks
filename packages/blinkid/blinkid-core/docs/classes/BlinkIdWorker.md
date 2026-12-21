[**@microblink/blinkid-core**](../README.md)

***

[@microblink/blinkid-core](../README.md) / BlinkIdWorker

# Class: BlinkIdWorker

The BlinkID worker.

## Constructors

### Constructor

> **new BlinkIdWorker**(): `BlinkIdWorker`

#### Returns

`BlinkIdWorker`

## Properties

### progressStatusCallback?

> `optional` **progressStatusCallback?**: [`ProgressStatusCallback`](../type-aliases/ProgressStatusCallback.md)

Progress callback used during initialization.

## Methods

### \[finalizer\]()

> **\[finalizer\]**(): `void`

This method is called when the worker is terminated.

#### Returns

`void`

***

### createScanningSession()

> **createScanningSession**(`sessionSettings?`, `options?`): `Omit`\<[`BlinkIdScanningSession`](../type-aliases/BlinkIdScanningSession.md), `"process"` \| `"getResult"` \| `"deleteLater"` \| `"isAliasOf"`\> & `object` & `ProxyMarked`

This method creates a BlinkID scanning session.

#### Parameters

##### sessionSettings?

[`BlinkIdCreateScanningSessionSettings`](../type-aliases/BlinkIdCreateScanningSessionSettings.md)

The options for the session. Scanning settings are the ones given at initialization.

##### options?

[`BlinkIdCreateScanningSessionOptions`](../type-aliases/BlinkIdCreateScanningSessionOptions.md)

#### Returns

The session.

***

### getDefaultRedactionSettings()

> **getDefaultRedactionSettings**(`documentType`): [`RedactionSettings`](../type-aliases/RedactionSettings.md)

#### Parameters

##### documentType

[`DocumentClassInfo`](../type-aliases/DocumentClassInfo.md)

#### Returns

[`RedactionSettings`](../type-aliases/RedactionSettings.md)

***

### initBlinkId()

> **initBlinkId**(`settings`, `progressCallback?`): `Promise`\<`void`\>

This method initializes everything. The user and scanning settings of a new call replace the active ones only once
it succeeds.

#### Parameters

##### settings

[`BlinkIdWorkerInitSettings`](../type-aliases/BlinkIdWorkerInitSettings.md)

##### progressCallback?

[`ProgressStatusCallback`](../type-aliases/ProgressStatusCallback.md)

#### Returns

`Promise`\<`void`\>

***

### reportPinglet()

> **reportPinglet**(`pinglet`): `void`

#### Parameters

##### pinglet

[`Ping`](../type-aliases/Ping.md)

#### Returns

`void`

***

### sendPinglets()

> **sendPinglets**(): `void`

#### Returns

`void`

***

### terminate()

> **terminate**(): `Promise`\<`void`\>

Terminates the workers and the Wasm runtime.

#### Returns

`Promise`\<`void`\>
