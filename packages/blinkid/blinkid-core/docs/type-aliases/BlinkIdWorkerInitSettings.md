[**@microblink/blinkid-core**](../README.md)

***

[@microblink/blinkid-core](../README.md) / BlinkIdWorkerInitSettings

# Type Alias: BlinkIdWorkerInitSettings

> **BlinkIdWorkerInitSettings** = `object`

Initialization settings for the BlinkID worker.

These settings control how the BlinkID worker is initialized and configured, including resource locations, memory
allocation, and build variants.

## Properties

### initialMemory?

> `optional` **initialMemory?**: `number`

The initial memory allocation for the Wasm module, in megabytes. Larger values may improve performance but increase
memory usage.

***

### licenseKey

> **licenseKey**: `string`

The license key required to unlock and use the BlinkID SDK. This must be a valid license key obtained from
Microblink.

***

### microblinkProxyUrl?

> `optional` **microblinkProxyUrl?**: `string`

The URL of the Microblink proxy server. This proxy handles requests to Microblink's Baltazar and Ping servers.

**Requirements:**

- Must be a valid HTTPS URL
- The proxy server must implement the expected Microblink API endpoints
- This feature is only available if explicitly permitted by your license

**Endpoints:**

- Ping: `{proxyUrl}/ping`
- Baltazar: `{proxyUrl}/api/v2/status/check`

#### Example

```ts
"https://your-proxy.example.com";
```

***

### modelResourcesLocation?

> `optional` **modelResourcesLocation?**: `string`

The folder with the BlinkID model packs. Each configuration downloads one model file (a prebuilt pack), requested
as `${modelResourcesLocation}/${packFilename}`.

Defaults to the `resources/models` directory under `resourcesLocation`, next to the Wasm files. Set it to
`BLINKID_MODELS_CDN_URL` to download the models from the Microblink CDN instead. `loadBlinkIdCore` resolves a
relative location against the page.

***

### otaResources?

> `optional` **otaResources?**: [`BlinkIdOtaResourceSettings`](BlinkIdOtaResourceSettings.md)

Optional browser-only OTA resource settings.

Hosted baseline resources are always loaded. Provider update checks are enabled by default; set `checkForUpdates`
to `false` to skip the provider.

***

### resourceDownloadTimeoutMs?

> `optional` **resourceDownloadTimeoutMs?**: `number`

Maximum time, in milliseconds, without receiving response headers or body data for each Wasm, model, or OTA
request.

The timer resets whenever data arrives, so this does not limit the total duration of a slow download.

#### Default Value

`60_000`

***

### resourcesLocation?

> `optional` **resourcesLocation?**: `string`

The parent directory where the `/resources` directory is hosted. Defaults to `window.location.href`, at the root of
the current page.

***

### scanningSettings?

> `optional` **scanningSettings?**: [`PartialScanningSettingsInput`](PartialScanningSettingsInput.md)

The scanning settings used by every scanning session. Only the modules they enable are downloaded and loaded. To
change them, initialize the SDK again.

***

### userId

> **userId**: `string`

A unique identifier for the user/session. Used for analytics and tracking purposes.

***

### wasmVariant?

> `optional` **wasmVariant?**: [`WasmVariant`](WasmVariant.md)

The WebAssembly module variant to use. Different variants may offer different performance/size tradeoffs.
