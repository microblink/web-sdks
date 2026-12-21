[**@microblink/camera-manager**](../../README.md)

***

[@microblink/camera-manager](../../README.md) / [index](../README.md) / CameraManagerStore

# Type Alias: CameraManagerStore

> **CameraManagerStore** = `object`

The camera manager store.

## Properties

### cameraPermission

> **cameraPermission**: [`CameraPermission`](CameraPermission.md)

Browser camera permission.

***

### cameras

> **cameras**: [`Camera`](../classes/Camera.md)[]

All detected cameras, before name and facing filters.

***

### demotedCameraNamePatterns

> **demotedCameraNamePatterns**: readonly `string`[]

Case-insensitive name fragments of cameras that are never selected automatically when another camera is available.
Users can still select these cameras manually.

***

### errorState?

> `optional` **errorState?**: `Error` \| [`CameraError`](../classes/CameraError.md)

If the Camera manager has encountered an error, this will be set to the error.

***

### excludedCameraNamePatterns

> **excludedCameraNamePatterns**: readonly `string`[]

Case-insensitive name fragments to exclude from available cameras.

***

### extractionArea?

> `optional` **extractionArea?**: [`ExtractionArea`](ExtractionArea.md)

Defines the area of the video which will be sent for processing.

***

### facingFilter?

> `optional` **facingFilter?**: [`FacingMode`](FacingMode.md)[]

The facing mode filter that will be used to filter the available cameras. Can be a single facing mode or an array
of facing modes.

***

### isQueryingCameras

> **isQueryingCameras**: `boolean`

Indicates if camera list is currently being queried.

***

### isSwappingCamera

> **isSwappingCamera**: `boolean`

Indicates if the camera is currently being swapped.

***

### mirrorX

> **mirrorX**: `boolean`

Indicates if the captured frames will be mirrored horizontally

***

### playbackState

> **playbackState**: [`PlaybackState`](PlaybackState.md)

Capturing / playing / idle.

***

### selectedCamera?

> `optional` **selectedCamera?**: [`Camera`](../classes/Camera.md)

The currently selected camera.

***

### videoElement?

> `optional` **videoElement?**: `HTMLVideoElement`

The video element that will display the camera stream.

***

### videoResolution?

> `optional` **videoResolution?**: [`Resolution`](Resolution.md)

The resolution of the video on the `videoElement`
