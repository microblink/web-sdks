[**@microblink/blinkid-core**](../README.md)

***

[@microblink/blinkid-core](../README.md) / loadBlinkIdCore

# Function: loadBlinkIdCore()

> **loadBlinkIdCore**(`settings`, `progressCallback?`): `Promise`\<\{ `progressStatusCallback?`: `Promise`\<`undefined`\> \| `Remote`\<[`ProgressStatusCallback`](../type-aliases/ProgressStatusCallback.md)\>; `createScanningSession`: `Promise`\<`Remote`\<`Omit`\<[`BlinkIdScanningSession`](../type-aliases/BlinkIdScanningSession.md), `"process"` \| `"getResult"` \| `"deleteLater"` \| `"isAliasOf"`\> & `object` & `ProxyMarked`\>\>; `getDefaultRedactionSettings`: `Promise`\<[`RedactionSettings`](../type-aliases/RedactionSettings.md)\>; `initBlinkId`: `Promise`\<`void`\>; `reportPinglet`: `Promise`\<`void`\>; `sendPinglets`: `Promise`\<`void`\>; `terminate`: `Promise`\<`void`\>; \}\>

Creates and initializes a BlinkID core instance.

## Parameters

### settings

Configuration for BlinkID initialization including license key and resources location

#### initialMemory?

`number`

The initial memory allocation for the Wasm module, in megabytes. Larger values may improve performance but increase
memory usage.

#### licenseKey

`string`

The license key required to unlock and use the BlinkID SDK. This must be a valid license key obtained from
Microblink.

#### microblinkProxyUrl?

`string`

The URL of the Microblink proxy server. This proxy handles requests to Microblink's Baltazar and Ping servers.

**Requirements:**

- Must be a valid HTTPS URL
- The proxy server must implement the expected Microblink API endpoints
- This feature is only available if explicitly permitted by your license

**Endpoints:**

- Ping: `{proxyUrl}/ping`
- Baltazar: `{proxyUrl}/api/v2/status/check`

**Example**

```ts
"https://your-proxy.example.com";
```

#### modelResourcesLocation?

`string`

The folder with the BlinkID model packs. Each configuration downloads one model file (a prebuilt pack), requested
as `${modelResourcesLocation}/${packFilename}`.

Defaults to the `resources/models` directory under `resourcesLocation`, next to the Wasm files. Set it to
`BLINKID_MODELS_CDN_URL` to download the models from the Microblink CDN instead. `loadBlinkIdCore` resolves a
relative location against the page.

#### otaResources?

[`BlinkIdOtaResourceSettings`](../type-aliases/BlinkIdOtaResourceSettings.md)

Optional browser-only OTA resource settings.

Hosted baseline resources are always loaded. Provider update checks are enabled by default; set `checkForUpdates`
to `false` to skip the provider.

#### resourceDownloadTimeoutMs?

`number`

Maximum time, in milliseconds, without receiving response headers or body data for each Wasm, model, or OTA
request.

The timer resets whenever data arrives, so this does not limit the total duration of a slow download.

**Default Value**

`60_000`

#### resourcesLocation?

`string`

The parent directory where the `/resources` directory is hosted. Defaults to `window.location.href`, at the root of
the current page.

#### scanningSettings?

`Partial`\<\{ `barcodeModule`: `Partial`\<[`BarcodeModuleSettings`](../type-aliases/BarcodeModuleSettings.md) \| `null`\>; `documentCaptureModule`: `Partial`\<[`DocumentCaptureModuleSettings`](../type-aliases/DocumentCaptureModuleSettings.md) \| `null`\>; `maxAllowedMismatchesPerField`: `number`; `mrzModule`: `Partial`\<[`MrzModuleSettings`](../type-aliases/MrzModuleSettings.md) \| `null`\>; `vizModule`: `Partial`\<[`VizModuleSettings`](../type-aliases/VizModuleSettings.md) \| `null`\>; \}\>

The scanning settings used by every scanning session. Only the modules they enable are downloaded and loaded. To
change them, initialize the SDK again.

#### userId?

`string`

A unique identifier for the user/session. Used for analytics and tracking purposes.

#### wasmVariant?

`"simd"` \| `"simd-threads"` \| `"simd-relaxed"` \| `"simd-relaxed-threads"`

The WebAssembly module variant to use. Different variants may offer different performance/size tradeoffs.

### progressCallback?

[`ProgressStatusCallback`](../type-aliases/ProgressStatusCallback.md)

Optional callback for tracking resource downloads across Wasm, model, and OTA files. Use
  `progress` as the monotonic display value because byte totals can change or reset during resource retries. The
  terminal event is emitted only after all selected OTA files have been persisted to MEMFS.

## Returns

`Promise`\<\{ `progressStatusCallback?`: `Promise`\<`undefined`\> \| `Remote`\<[`ProgressStatusCallback`](../type-aliases/ProgressStatusCallback.md)\>; `createScanningSession`: `Promise`\<`Remote`\<`Omit`\<[`BlinkIdScanningSession`](../type-aliases/BlinkIdScanningSession.md), `"process"` \| `"getResult"` \| `"deleteLater"` \| `"isAliasOf"`\> & `object` & `ProxyMarked`\>\>; `getDefaultRedactionSettings`: `Promise`\<[`RedactionSettings`](../type-aliases/RedactionSettings.md)\>; `initBlinkId`: `Promise`\<`void`\>; `reportPinglet`: `Promise`\<`void`\>; `sendPinglets`: `Promise`\<`void`\>; `terminate`: `Promise`\<`void`\>; \}\>

Promise that resolves with initialized BlinkID core instance

## Throws

Error if initialization fails
