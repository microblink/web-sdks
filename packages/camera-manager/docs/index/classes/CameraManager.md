[**@microblink/camera-manager**](../../README.md)

***

[@microblink/camera-manager](../../README.md) / [index](../README.md) / CameraManager

# Class: CameraManager

The CameraManager class.

## See

https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/getCapabilities for more details.

## Constructors

### Constructor

> **new CameraManager**(`options?`, `videoFrameProcessorOptions?`): `CameraManager`

Creates a new CameraManager instance.

#### Parameters

##### options?

`Partial`\<[`CameraManagerOptions`](../type-aliases/CameraManagerOptions.md)\> = `{}`

The options for the CameraManager.

##### videoFrameProcessorOptions?

[`VideoFrameProcessorInitOptions`](../type-aliases/VideoFrameProcessorInitOptions.md)

The options for the VideoFrameProcessor.

#### Returns

`CameraManager`

## Properties

### getState

> **getState**: () => [`CameraManagerStore`](../type-aliases/CameraManagerStore.md) = `store.getState`

Gets the current internal state of the CameraManager.

#### Returns

[`CameraManagerStore`](../type-aliases/CameraManagerStore.md)

The current state of the CameraManager

***

### subscribe

> **subscribe**: \{(`listener`): () => `void`; \<`U`\>(`selector`, `listener`, `options?`): () => `void`; \} = `store.subscribe`

Allows the user to subscribe to state changes inside the Camera Manager. Implemented using Zustand. For usage
information, see

#### Call Signature

> (`listener`): () => `void`

##### Parameters

###### listener

(`selectedState`, `previousSelectedState`) => `void`

##### Returns

() => `void`

#### Call Signature

> \<`U`\>(`selector`, `listener`, `options?`): () => `void`

##### Type Parameters

###### U

`U`

##### Parameters

###### selector

(`state`) => `U`

###### listener

(`selectedState`, `previousSelectedState`) => `void`

###### options?

##### Returns

() => `void`

#### Returns

A cleanup function to remove the subscription

#### See

https://github.com/pmndrs/zustand#using-subscribe-with-selector for more details.

## Accessors

### extractionArea

#### Get Signature

> **get** **extractionArea**(): [`ExtractionArea`](../type-aliases/ExtractionArea.md) \| `undefined`

Gets the area of the video frame that will be extracted.

##### Returns

[`ExtractionArea`](../type-aliases/ExtractionArea.md) \| `undefined`

The area of the video frame that will be extracted.

***

### isActive

#### Get Signature

> **get** **isActive**(): `boolean`

True if there is a video playing or capturing

##### See

https://developer.mozilla.org/en-US/docs/Web/API/MediaSession/playbackState for more details.

##### Returns

`boolean`

***

### resolution

#### Get Signature

> **get** **resolution**(): `"720p"` \| `"1080p"` \| `"4k"`

The desired video resolution for camera streams. This is used as the ideal resolution when starting camera streams.
If a camera doesn't support the specified resolution, the camera will automatically fall back to the next lower
supported resolution in this order: 4k → 1080p → 720p. The actual resolution used may differ from this setting
based on camera capabilities and system constraints.

##### Returns

`"720p"` \| `"1080p"` \| `"4k"`

***

### selectedCamera

#### Get Signature

> **get** **selectedCamera**(): [`Camera`](Camera.md) \| `undefined`

##### Returns

[`Camera`](Camera.md) \| `undefined`

***

### userInitiatedAbort

#### Get Signature

> **get** **userInitiatedAbort**(): `boolean`

If true, the user has initiated an abort. This will prevent the CameraManager from throwing errors when the user
interrupts the process.

##### Returns

`boolean`

#### Set Signature

> **set** **userInitiatedAbort**(`value`): `void`

##### Parameters

###### value

`boolean`

##### Returns

`void`

## Methods

### addErrorCallback()

> **addErrorCallback**(`errorCallback`): () => `boolean`

#### Parameters

##### errorCallback

[`ErrorCallback`](../type-aliases/ErrorCallback.md)

#### Returns

() => `boolean`

***

### addFrameCaptureCallback()

> **addFrameCaptureCallback**(`frameCaptureCallback`): () => `boolean`

Adds a callback that will be triggered on each frame when the playback state is "capturing".

#### Parameters

##### frameCaptureCallback

[`FrameCaptureCallback`](../type-aliases/FrameCaptureCallback.md)

The callback to add.

#### Returns

A cleanup function to remove the callback

() => `boolean`

***

### filterCameraDevices()

> **filterCameraDevices**(`cameras`, `facingFilter?`, `excludedCameraNamePatterns?`): [`Camera`](Camera.md)[]

Returns cameras that match the shared name and facing filters.

#### Parameters

##### cameras

[`Camera`](Camera.md)[]

##### facingFilter?

[`FacingMode`](../type-aliases/FacingMode.md)[] \| `undefined`

##### excludedCameraNamePatterns?

readonly `string`[] = `...`

#### Returns

[`Camera`](Camera.md)[]

***

### getCameraDevices()

> **getCameraDevices**(): `Promise`\<[`Camera`](Camera.md)[]\>

Returns the cameras available after the shared filters are applied.

#### Returns

`Promise`\<[`Camera`](Camera.md)[]\>

***

### initVideoElement()

> **initVideoElement**(`videoElement`): `void`

Initializes the CameraManager with a video element.

#### Parameters

##### videoElement

`HTMLVideoElement`

The video element to initialize.

#### Returns

`void`

***

### pausePlayback()

> **pausePlayback**(): `void`

Pauses the video playback. This will also stop the capturing process.

#### Returns

`void`

***

### refreshCameraDevices()

> **refreshCameraDevices**(): `Promise`\<`void`\>

Refreshes available devices on the system and updates the state.

#### Returns

`Promise`\<`void`\>

Resolves when the camera devices are refreshed

***

### releaseVideoElement()

> **releaseVideoElement**(): `void`

Cleans up the video element, and stops the stream.

#### Returns

`void`

***

### reset()

> **reset**(): `void`

Resets the CameraManager and stops all streams.

#### Returns

`void`

***

### selectCamera()

> **selectCamera**(`camera`): `Promise`\<`void`\>

Select a camera device from available ones.

#### Parameters

##### camera

[`Camera`](Camera.md)

The camera to select.

#### Returns

`Promise`\<`void`\>

***

### setCameraMirrorX()

> **setCameraMirrorX**(`mirrorX`): `void`

If true, the video and captured frames will be mirrored horizontally.

#### Parameters

##### mirrorX

`boolean`

If true, the video and captured frames will be mirrored horizontally.

#### Returns

`void`

***

### setDemotedCameraNamePatterns()

> **setDemotedCameraNamePatterns**(`patterns?`): `void`

Sets the camera name fragments that are never selected automatically while another camera is available. Demoted
cameras stay in camera lists, so users can select them. Cameras that match the excluded patterns are removed from
the lists even when they also match a demoted pattern.

#### Parameters

##### patterns?

`boolean` \| readonly `string`[]

`true` (default) uses the default patterns, `false` demotes no camera, a list sets custom
  patterns.

#### Returns

`void`

***

### setExcludedCameraNamePatterns()

> **setExcludedCameraNamePatterns**(`patterns`): `void`

Sets the camera name fragments excluded from camera lists for all managers. Pass an empty list to include all
cameras.

#### Parameters

##### patterns

readonly `string`[]

#### Returns

`void`

***

### setExtractionArea()

> **setExtractionArea**(`extractionArea`): `void`

Sets the area of the video frame that will be extracted.

#### Parameters

##### extractionArea

[`ExtractionArea`](../type-aliases/ExtractionArea.md)

The area of the video frame that will be extracted.

#### Returns

`void`

***

### setFacingFilter()

> **setFacingFilter**(`facingFilter`): `void`

Sets the facing filter.

#### Parameters

##### facingFilter

[`FacingMode`](../type-aliases/FacingMode.md)[]

The facing filter.

#### Returns

`void`

***

### setResolution()

> **setResolution**(`resolution`): `Promise`\<`void`\>

Sets the desired video resolution for camera streams. This is used as the ideal resolution when starting camera
streams. If a camera doesn't support the specified resolution, the camera will automatically fall back to the next
lower supported resolution in this order: 4k → 1080p → 720p. If there's an active stream, it will be restarted with
the new resolution.

#### Parameters

##### resolution

`"720p"` \| `"1080p"` \| `"4k"`

The ideal resolution to set for camera streams.

#### Returns

`Promise`\<`void`\>

***

### startCameraStream()

> **startCameraStream**(`params?`): `Promise`\<`void`\>

Starts a best-effort camera stream. Will pick a camera automatically if none is selected.

#### Parameters

##### params?

[`StartCameraStreamOptions`](../type-aliases/StartCameraStreamOptions.md) = `{}`

The parameters for the camera stream.

#### Returns

`Promise`\<`void`\>

Resolves when the camera stream starts

***

### startFrameCapture()

> **startFrameCapture**(): `Promise`\<`void`\>

Starts capturing frames from the video element.

#### Returns

`Promise`\<`void`\>

Resolves when frame capture starts

***

### startPlayback()

> **startPlayback**(): `Promise`\<`void`\>

Starts the video playback

#### Returns

`Promise`\<`void`\>

Resolves when playback starts

***

### stopFrameCapture()

> **stopFrameCapture**(): `void`

Pauses capturing frames, without stopping playback.

#### Returns

`void`

***

### stopStream()

> **stopStream**(): `void`

Stops the currently active stream. Also stops the video playback and capturing process.

#### Returns

`void`
