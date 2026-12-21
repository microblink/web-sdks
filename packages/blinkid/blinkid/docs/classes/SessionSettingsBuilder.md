[**@microblink/blinkid**](../README.md)

***

[@microblink/blinkid](../README.md) / SessionSettingsBuilder

# Class: SessionSettingsBuilder

Builds the session settings presets. They need no SDK, so they can pick the modules to load before it loads.

## Constructors

### Constructor

> **new SessionSettingsBuilder**(): `SessionSettingsBuilder`

#### Returns

`SessionSettingsBuilder`

## Methods

### buildDocumentPhotoSettings()

> **buildDocumentPhotoSettings**(`useCase?`): `object`

#### Parameters

##### useCase?

[`DocumentPhotoUseCase`](../type-aliases/DocumentPhotoUseCase.md)

#### Returns

##### inputImageSource

> **inputImageSource**: [`InputImageSource`](../type-aliases/InputImageSource.md)

The type of image source for the scanning session.

Defines whether the images are sourced from a video stream or a single photo, as defined by `InputImageSource`. The
default is set to `video` for real-time scanning through a camera feed.

- `video` - Uses continuous camera feed for scanning
- `photo` - Uses a single captured photo for scanning

###### Default Value

`video`

##### scanningMode

> **scanningMode**: [`ScanningMode`](../type-aliases/ScanningMode.md)

The scanning mode to be used during the scanning session.

Specifies whether the scanning is for a single side of a document or multiple sides, as defined in `ScanningMode`.
The default is set to `automatic`, which automatically determines the number of sides to scan based on the detected
document type.

- `automatic` - Automatically determines required sides
- `single` - Scans only one side

###### Default Value

`automatic`

##### scanningSettings

> **scanningSettings**: `object`

###### scanningSettings.barcodeModule

> **barcodeModule**: [`BarcodeModuleSettings`](../type-aliases/BarcodeModuleSettings.md) \| `null`

Settings for the barcode extraction module.

This module manages the detection and data extraction from various 1D and 2D barcode formats (such as PDF417, QR
codes, and various retail codes).

If barcode is present on the document, an extraction becomes mandatory if supported.

For supported documents, the requirement for its presence is determined by document rules. For unsupported
documents, presence is optional.

This setting can function independently of document capture module. If enabled and document capture module is
disabled session will be set to extract barcode immediately at the initialization.

###### scanningSettings.documentCaptureModule

> **documentCaptureModule**: \{ `blurSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `cropType`: [`InputImageCropType`](../type-aliases/InputImageCropType.md); `documentImageReturnEnabled`: `boolean`; `dotsPerInch`: `number`; `extensionFactor`: `number`; `faceImageExtractionEnabled`: `boolean`; `faceImagePresenceMandatory`: `boolean`; `glareSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `imageWithBlurRejected?`: `boolean`; `imageWithGlareRejected?`: `boolean`; `imageWithHandOcclusionRejected?`: `boolean`; `imageWithPoorLightingRejected`: `boolean`; `inputImageMargin?`: `number`; `inputImageReturnEnabled`: `boolean`; `inputImageSelectionStrategy`: [`InputImageSelectionStrategy`](../type-aliases/InputImageSelectionStrategy.md); `passportDataPageScanOnly`: `boolean`; `secondSideWithNoExtractableDataSkipped`: `boolean`; `signatureImageExtractionEnabled`: `boolean`; `signatureImagePresenceMandatory`: `boolean`; `tiltSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `unsupportedDocumentsAllowed`: `boolean`; \} \| `null`

###### Union Members

###### Type Literal

\{ `blurSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `cropType`: [`InputImageCropType`](../type-aliases/InputImageCropType.md); `documentImageReturnEnabled`: `boolean`; `dotsPerInch`: `number`; `extensionFactor`: `number`; `faceImageExtractionEnabled`: `boolean`; `faceImagePresenceMandatory`: `boolean`; `glareSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `imageWithBlurRejected?`: `boolean`; `imageWithGlareRejected?`: `boolean`; `imageWithHandOcclusionRejected?`: `boolean`; `imageWithPoorLightingRejected`: `boolean`; `inputImageMargin?`: `number`; `inputImageReturnEnabled`: `boolean`; `inputImageSelectionStrategy`: [`InputImageSelectionStrategy`](../type-aliases/InputImageSelectionStrategy.md); `passportDataPageScanOnly`: `boolean`; `secondSideWithNoExtractableDataSkipped`: `boolean`; `signatureImageExtractionEnabled`: `boolean`; `signatureImagePresenceMandatory`: `boolean`; `tiltSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `unsupportedDocumentsAllowed`: `boolean`; \}

###### blurSensitivityLevel

> **blurSensitivityLevel**: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md)

The sensitivity of blur detection in the document image.

Defines the severity of blur detected in the document image, as defined in `SensitivityLevel`. Values range from
`Off` (detection NotAvailable) to higher sensitivity levels of blur detection. Low – less sensitive to blur; if
something is detected as blur, it is almost certainly actual blur, but some amount of blur may not be detected at
all. High – highly sensitive to blur; it may detect as blur even something that only resembles blur.

###### Default

```ts
"mid"
```

###### cropType

> **cropType**: [`InputImageCropType`](../type-aliases/InputImageCropType.md)

Specifies whether the input image is already cropped, likely cropped, or not cropped.

When set to `"cropped"`, the input image must consist solely of the already cropped and corrected document.

When set to `"unknown"`, the recognizer first attempts extraction as if the image is cropped, then falls back to
the regular localization pipeline if extraction fails.

`"cropped"` and `"unknown"` are applicable only to `Photo` sources and will cause a validation error for `Video`.

###### Default

```ts
"not-cropped"
```

###### documentImageReturnEnabled

> **documentImageReturnEnabled**: `boolean`

Indicates whether the document image should be returned.

###### Default

```ts
false
```

###### dotsPerInch

> **dotsPerInch**: `number`

The DPI value for the cropped document, face and signature image.

Allowed values range is [100, 400].

###### Default

```ts
250
```

###### extensionFactor

> **extensionFactor**: `number`

The extension factor for the cropped document image. Applicable only to document images.

Allowed values range is [0.0, 1.0].

###### Default

```ts
0.0
```

###### faceImageExtractionEnabled

> **faceImageExtractionEnabled**: `boolean`

Enables the extraction of the document's face image.

If face image is present on the document, an extraction becomes mandatory for supported documents. The requirement
for its presence is determined by document rules.

For unsupported documents, presence is optional.

###### Default

```ts
false
```

###### faceImagePresenceMandatory

> **faceImagePresenceMandatory**: `boolean`

If set to true, face image presence will be mandatory for the scanned document.

For `Automatic` scanning mode, document side with the face image must be scanned first.

In case of a timeout and advancement to the next step in the scanning flow, if a face image is detected on the
scanned side but cannot be extracted, the presence requirement is considered fulfilled. As a result, face image
extraction will no longer be a requirement to complete the scan on next side.

###### Default

```ts
false
```

###### glareSensitivityLevel

> **glareSensitivityLevel**: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md)

The sensitivity of glare detection in the document image.

Defines the severity of glare detected in the document image, as defined in `SensitivityLevel`. Values range from
`Off` (detection NotAvailable) to higher sensitivity levels of glare detection. Low – less sensitive to glare; if
something is detected as glare, it is almost certainly actual glare, but some amount of glare may not be detected
at all. High – highly sensitive to glare; it may detect as glare even something that only resembles glare.

###### Default

```ts
"mid"
```

###### imageWithBlurRejected?

> `optional` **imageWithBlurRejected?**: `boolean`

Indicates whether images with detected blur should be rejected.

A value of `true` means images with detected blur will be excluded from further processing. If glare is detected,
`ProcessingStatus` will be `ImagePreprocessingFailed`.

A value of `false` means images will be processed even if blur is detected, and the blur status will be reported in
the `ProcessResult`.

Default behavior depends on `blurSensitivityLevel`:

- `Low`, `Mid`, `High`: Defaults to `true`.
- `Off`: Defaults to `false`. This setting is not applicable if sensitivity level is `Off` and setting it to `true`
  will result in a settings validation failure.

###### Default

```ts
true
```

###### imageWithGlareRejected?

> `optional` **imageWithGlareRejected?**: `boolean`

Indicates whether images with detected glare should be rejected.

A value of `true` means images with detected glare will be excluded from further processing. If glare is detected,
`ProcessingStatus` will be `ImagePreprocessingFailed`.

A value of `false` means images will be processed even if glare is detected, and the glare status will be reported
in the `ProcessResult`.

Default behavior depends on `glareSensitivityLevel`:

- `Low`, `Mid`, `High`: Defaults to `true`.
- `Off`: Defaults to `false`. This setting is not applicable if sensitivity level is `Off` and Setting it to `true`
  will result in a settings validation failure.

###### Default

```ts
true
```

###### imageWithHandOcclusionRejected?

> `optional` **imageWithHandOcclusionRejected?**: `boolean`

Indicates whether images occluded by hand should be rejected.

When set to `true`, images where a hand is detected covering parts of the document will be excluded from further
processing. If occlusion is detected, `ProcessingStatus` will be `ImagePreprocessingFailed` and hand occlusion
status will be reported in the `ProcessResult`.

Default behavior depends on `cropType`:

- `"cropped"`: Defaults to `false`. This setting is not applicable. Setting this to `true` while `cropType` is
  `"cropped"` will result in a settings validation failure.
- `"not-cropped"` and `"unknown"`: Defaults to `true`. Images with hand occlusion are rejected.

###### Default

```ts
true
```

###### imageWithPoorLightingRejected

> **imageWithPoorLightingRejected**: `boolean`

Indicates whether images with poor lighting conditions should be rejected.

Poor lighting conditions are represented as either `TooBright` or `TooDark` document images, as defined in the
`ImageAnalysisLightingStatus` type.

A value of `true` means images with poor lighting conditions will be excluded from further processing to prevent
images with inadequate lighting from being used.

If poor light conditions are detected, `ProcessingStatus` will be `ImagePreprocessingFailed` and lighting status
will be reported in the `ProcessResult`.

###### Default

```ts
true
```

###### inputImageMargin?

> `optional` **inputImageMargin?**: `number`

Defines the minimum required margin between the document and the edge of the input image, expressed as a percentage
of the image dimensions.

This setting ensures compliance with regulations in certain countries that mandate documents be stored with
adequate visual margins.

This setting is only applicable for the 'Video' input source Providing this setting for 'Photo' will result in a
settings validation failure.

Allowed values range is [0.0, 1.0].

Defaults to '0.02f' for `Video` mode (recommended).

###### Default

```ts
0.02
```

###### inputImageReturnEnabled

> **inputImageReturnEnabled**: `boolean`

Indicates whether input images should be returned in the result.

Save the input images at the moment of the data extraction or timeout. This significantly increases memory
consumption. The scanning performance is not affected.

###### Default

```ts
false
```

###### inputImageSelectionStrategy

> **inputImageSelectionStrategy**: [`InputImageSelectionStrategy`](../type-aliases/InputImageSelectionStrategy.md)

Represents the strategy used to select the best input image from a pool of stable input images.

Available strategies are `"single-image"`, `"optimize-for-speed"`, `"default"`, and `"optimize-for-quality"`. The
`"default"` strategy represents a trade-off between speed and quality, while `"optimize-for-speed"` and
`"optimize-for-quality"` are optimized for speed and quality respectively.

This setting is only applicable for the `Video` input image source.

###### Default

```ts
"default"
```

###### passportDataPageScanOnly

> **passportDataPageScanOnly**: `boolean`

Indicates whether only the passport data page (the page containing the MRZ) should be scanned.

If set to `false`, the scanning process will require a second page scan for certain passport types that support it.

Default value is `true`.

Note for `ScanningMode`:

- `Automatic`: Can be toggled as needed.
- `Single`: This must remain `true`. Since only one side is captured in this mode, setting this to `false` will
  result in a settings validation failure.

###### Default

```ts
true
```

###### secondSideWithNoExtractableDataSkipped

> **secondSideWithNoExtractableDataSkipped**: `boolean`

Indicates whether the back side scan should be skipped if that side supports image capture only (no MRZ, Barcode,
etc.).

Some documents have a back side that is supported for capture but contains no extractable data. These sides can be
captured only.

When `true`, processing stops after the front side for these documents. When `false`, the back side is captured
even if no data is extracted.

Default value is `true`.

Note for `ScanningMode`:

- `Automatic`: Can be toggled as needed to optimize the flow.
- `Single`: This must remain `true`. Since only one side is captured in this mode, setting this to `false` will
  result in a settings validation failure.

###### Default

```ts
true
```

###### signatureImageExtractionEnabled

> **signatureImageExtractionEnabled**: `boolean`

Enables the extraction of the document's signature image.

If signature image is present on the document, an extraction becomes mandatory for supported documents. The
requirement for its presence is determined by document rules.

For unsupported documents, the signature image is searched on the whole document and its presence is optional.

###### Default

```ts
false
```

###### signatureImagePresenceMandatory

> **signatureImagePresenceMandatory**: `boolean`

If set to true, signature image presence will be mandatory for the scanned document.

The only side in `Single` scanning mode, or the back side in `Automatic` scanning mode, fails with
`image-return-failed` until a side produces a signature image. A supported document without signature rules can't
be scanned with this setting.

Requires `signatureImageExtractionEnabled`.

###### Default

```ts
false
```

###### tiltSensitivityLevel

> **tiltSensitivityLevel**: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md)

The sensitivity of allowed detected tilt of the document in the image.

Defines the severity of allowed detected tilt of the document in the image, as defined in `SensitivityLevel`.
Values range from `Off` (detection NotAvailable) to higher sensitivity levels of allowed tilt. Low – less sensitive
to tilt. High – highly sensitive to tilt.

###### Default

```ts
"mid"
```

###### unsupportedDocumentsAllowed

> **unsupportedDocumentsAllowed**: `boolean`

Enables the scanning and processing of unsupported document types.

A document is considered unsupported if its classification result is `OTHER`.

###### Default

```ts
false
```

***

`null`

###### scanningSettings.maxAllowedMismatchesPerField

> **maxAllowedMismatchesPerField**: `number`

The maximum allowed mismatches per field during data matching.

Configures the maximum number of characters per field that can be inconsistent during data matching. By default, no
mismatches are allowed.

###### scanningSettings.mrzModule

> **mrzModule**: [`MrzModuleSettings`](../type-aliases/MrzModuleSettings.md) \| `null`

Settings for the MRZ (Machine Readable Zone) extraction module.

This module is dedicated to the detection and parsing of machine-readable zone typically found on passports, visas,
and identity cards.

If Mrz is present on the document, an extraction becomes mandatory if supported.

For supported documents, the requirement for its presence is determined by document rules. For unsupported
documents, presence is optional.

This setting requires document capture module to be enabled. Disabling document document capture module will result
in a settings validation failure.

###### scanningSettings.vizModule

> **vizModule**: \{ `characterValidationEnabled`: `boolean`; `presenceMandatory`: `boolean`; `resultAggregationEnabled?`: `boolean`; \} \| `null`

###### Union Members

###### Type Literal

\{ `characterValidationEnabled`: `boolean`; `presenceMandatory`: `boolean`; `resultAggregationEnabled?`: `boolean`; \}

###### characterValidationEnabled

> **characterValidationEnabled**: `boolean`

Indicates whether character validation is enabled.

Allow only results containing expected characters for a given field. Each field is validated against a set of
rules. All fields have to be successfully validated in order to successfully scan a document. Setting is used to
improve scanning accuracy.

If set to `true`, when an invalid character is detected `ProcessingStatus::InvalidCharactersFound` is returned.

###### Default

```ts
true
```

###### presenceMandatory

> **presenceMandatory**: `boolean`

If set to true, Viz presence becomes mandatory for the scanned document.

For Single ScanningMode, the Viz must be present on the scanned side. Only the front side of supported documents
can be scanned. For Automatic ScanningMode, this setting won't affect the default behaviour; front side must be
scanned first followed by the back side.

In case of a timeout and advancement to the next step in the scanning flow, if a Viz was not extracted fully from a
front side, we'll proceed to extract Viz from the back side, if present.

###### Default

```ts
false
```

###### resultAggregationEnabled?

> `optional` **resultAggregationEnabled?**: `boolean`

Indicates whether the aggregation of data from multiple input images is enabled.

Disabling this setting will yield higher-quality captured images, but it may slow down the scanning process due to
the additional effort required to find the optimal image.

Enabling this setting will simplify the extraction process, but the extracted data will be aggregated from multiple
images instead of being sourced from a single image.

This setting is only applicable to the 'Video' input source. For 'Video', it defaults to 'true'. Providing this
setting for a 'Photo' source will result in a settings validation failure.

###### Default

```ts
true for 'Video' input source, false for 'Photo' input source
```

***

`null`

***

### buildDocumentVideoSettings()

> **buildDocumentVideoSettings**(`useCase?`): `object`

#### Parameters

##### useCase?

[`DocumentVideoUseCase`](../type-aliases/DocumentVideoUseCase.md)

#### Returns

##### inputImageSource

> **inputImageSource**: [`InputImageSource`](../type-aliases/InputImageSource.md)

The type of image source for the scanning session.

Defines whether the images are sourced from a video stream or a single photo, as defined by `InputImageSource`. The
default is set to `video` for real-time scanning through a camera feed.

- `video` - Uses continuous camera feed for scanning
- `photo` - Uses a single captured photo for scanning

###### Default Value

`video`

##### scanningMode

> **scanningMode**: [`ScanningMode`](../type-aliases/ScanningMode.md)

The scanning mode to be used during the scanning session.

Specifies whether the scanning is for a single side of a document or multiple sides, as defined in `ScanningMode`.
The default is set to `automatic`, which automatically determines the number of sides to scan based on the detected
document type.

- `automatic` - Automatically determines required sides
- `single` - Scans only one side

###### Default Value

`automatic`

##### scanningSettings

> **scanningSettings**: `object`

###### scanningSettings.barcodeModule

> **barcodeModule**: [`BarcodeModuleSettings`](../type-aliases/BarcodeModuleSettings.md) \| `null`

Settings for the barcode extraction module.

This module manages the detection and data extraction from various 1D and 2D barcode formats (such as PDF417, QR
codes, and various retail codes).

If barcode is present on the document, an extraction becomes mandatory if supported.

For supported documents, the requirement for its presence is determined by document rules. For unsupported
documents, presence is optional.

This setting can function independently of document capture module. If enabled and document capture module is
disabled session will be set to extract barcode immediately at the initialization.

###### scanningSettings.documentCaptureModule

> **documentCaptureModule**: \{ `blurSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `cropType`: [`InputImageCropType`](../type-aliases/InputImageCropType.md); `documentImageReturnEnabled`: `boolean`; `dotsPerInch`: `number`; `extensionFactor`: `number`; `faceImageExtractionEnabled`: `boolean`; `faceImagePresenceMandatory`: `boolean`; `glareSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `imageWithBlurRejected?`: `boolean`; `imageWithGlareRejected?`: `boolean`; `imageWithHandOcclusionRejected?`: `boolean`; `imageWithPoorLightingRejected`: `boolean`; `inputImageMargin?`: `number`; `inputImageReturnEnabled`: `boolean`; `inputImageSelectionStrategy`: [`InputImageSelectionStrategy`](../type-aliases/InputImageSelectionStrategy.md); `passportDataPageScanOnly`: `boolean`; `secondSideWithNoExtractableDataSkipped`: `boolean`; `signatureImageExtractionEnabled`: `boolean`; `signatureImagePresenceMandatory`: `boolean`; `tiltSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `unsupportedDocumentsAllowed`: `boolean`; \} \| `null`

###### Union Members

###### Type Literal

\{ `blurSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `cropType`: [`InputImageCropType`](../type-aliases/InputImageCropType.md); `documentImageReturnEnabled`: `boolean`; `dotsPerInch`: `number`; `extensionFactor`: `number`; `faceImageExtractionEnabled`: `boolean`; `faceImagePresenceMandatory`: `boolean`; `glareSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `imageWithBlurRejected?`: `boolean`; `imageWithGlareRejected?`: `boolean`; `imageWithHandOcclusionRejected?`: `boolean`; `imageWithPoorLightingRejected`: `boolean`; `inputImageMargin?`: `number`; `inputImageReturnEnabled`: `boolean`; `inputImageSelectionStrategy`: [`InputImageSelectionStrategy`](../type-aliases/InputImageSelectionStrategy.md); `passportDataPageScanOnly`: `boolean`; `secondSideWithNoExtractableDataSkipped`: `boolean`; `signatureImageExtractionEnabled`: `boolean`; `signatureImagePresenceMandatory`: `boolean`; `tiltSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `unsupportedDocumentsAllowed`: `boolean`; \}

###### blurSensitivityLevel

> **blurSensitivityLevel**: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md)

The sensitivity of blur detection in the document image.

Defines the severity of blur detected in the document image, as defined in `SensitivityLevel`. Values range from
`Off` (detection NotAvailable) to higher sensitivity levels of blur detection. Low – less sensitive to blur; if
something is detected as blur, it is almost certainly actual blur, but some amount of blur may not be detected at
all. High – highly sensitive to blur; it may detect as blur even something that only resembles blur.

###### Default

```ts
"mid"
```

###### cropType

> **cropType**: [`InputImageCropType`](../type-aliases/InputImageCropType.md)

Specifies whether the input image is already cropped, likely cropped, or not cropped.

When set to `"cropped"`, the input image must consist solely of the already cropped and corrected document.

When set to `"unknown"`, the recognizer first attempts extraction as if the image is cropped, then falls back to
the regular localization pipeline if extraction fails.

`"cropped"` and `"unknown"` are applicable only to `Photo` sources and will cause a validation error for `Video`.

###### Default

```ts
"not-cropped"
```

###### documentImageReturnEnabled

> **documentImageReturnEnabled**: `boolean`

Indicates whether the document image should be returned.

###### Default

```ts
false
```

###### dotsPerInch

> **dotsPerInch**: `number`

The DPI value for the cropped document, face and signature image.

Allowed values range is [100, 400].

###### Default

```ts
250
```

###### extensionFactor

> **extensionFactor**: `number`

The extension factor for the cropped document image. Applicable only to document images.

Allowed values range is [0.0, 1.0].

###### Default

```ts
0.0
```

###### faceImageExtractionEnabled

> **faceImageExtractionEnabled**: `boolean`

Enables the extraction of the document's face image.

If face image is present on the document, an extraction becomes mandatory for supported documents. The requirement
for its presence is determined by document rules.

For unsupported documents, presence is optional.

###### Default

```ts
false
```

###### faceImagePresenceMandatory

> **faceImagePresenceMandatory**: `boolean`

If set to true, face image presence will be mandatory for the scanned document.

For `Automatic` scanning mode, document side with the face image must be scanned first.

In case of a timeout and advancement to the next step in the scanning flow, if a face image is detected on the
scanned side but cannot be extracted, the presence requirement is considered fulfilled. As a result, face image
extraction will no longer be a requirement to complete the scan on next side.

###### Default

```ts
false
```

###### glareSensitivityLevel

> **glareSensitivityLevel**: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md)

The sensitivity of glare detection in the document image.

Defines the severity of glare detected in the document image, as defined in `SensitivityLevel`. Values range from
`Off` (detection NotAvailable) to higher sensitivity levels of glare detection. Low – less sensitive to glare; if
something is detected as glare, it is almost certainly actual glare, but some amount of glare may not be detected
at all. High – highly sensitive to glare; it may detect as glare even something that only resembles glare.

###### Default

```ts
"mid"
```

###### imageWithBlurRejected?

> `optional` **imageWithBlurRejected?**: `boolean`

Indicates whether images with detected blur should be rejected.

A value of `true` means images with detected blur will be excluded from further processing. If glare is detected,
`ProcessingStatus` will be `ImagePreprocessingFailed`.

A value of `false` means images will be processed even if blur is detected, and the blur status will be reported in
the `ProcessResult`.

Default behavior depends on `blurSensitivityLevel`:

- `Low`, `Mid`, `High`: Defaults to `true`.
- `Off`: Defaults to `false`. This setting is not applicable if sensitivity level is `Off` and setting it to `true`
  will result in a settings validation failure.

###### Default

```ts
true
```

###### imageWithGlareRejected?

> `optional` **imageWithGlareRejected?**: `boolean`

Indicates whether images with detected glare should be rejected.

A value of `true` means images with detected glare will be excluded from further processing. If glare is detected,
`ProcessingStatus` will be `ImagePreprocessingFailed`.

A value of `false` means images will be processed even if glare is detected, and the glare status will be reported
in the `ProcessResult`.

Default behavior depends on `glareSensitivityLevel`:

- `Low`, `Mid`, `High`: Defaults to `true`.
- `Off`: Defaults to `false`. This setting is not applicable if sensitivity level is `Off` and Setting it to `true`
  will result in a settings validation failure.

###### Default

```ts
true
```

###### imageWithHandOcclusionRejected?

> `optional` **imageWithHandOcclusionRejected?**: `boolean`

Indicates whether images occluded by hand should be rejected.

When set to `true`, images where a hand is detected covering parts of the document will be excluded from further
processing. If occlusion is detected, `ProcessingStatus` will be `ImagePreprocessingFailed` and hand occlusion
status will be reported in the `ProcessResult`.

Default behavior depends on `cropType`:

- `"cropped"`: Defaults to `false`. This setting is not applicable. Setting this to `true` while `cropType` is
  `"cropped"` will result in a settings validation failure.
- `"not-cropped"` and `"unknown"`: Defaults to `true`. Images with hand occlusion are rejected.

###### Default

```ts
true
```

###### imageWithPoorLightingRejected

> **imageWithPoorLightingRejected**: `boolean`

Indicates whether images with poor lighting conditions should be rejected.

Poor lighting conditions are represented as either `TooBright` or `TooDark` document images, as defined in the
`ImageAnalysisLightingStatus` type.

A value of `true` means images with poor lighting conditions will be excluded from further processing to prevent
images with inadequate lighting from being used.

If poor light conditions are detected, `ProcessingStatus` will be `ImagePreprocessingFailed` and lighting status
will be reported in the `ProcessResult`.

###### Default

```ts
true
```

###### inputImageMargin?

> `optional` **inputImageMargin?**: `number`

Defines the minimum required margin between the document and the edge of the input image, expressed as a percentage
of the image dimensions.

This setting ensures compliance with regulations in certain countries that mandate documents be stored with
adequate visual margins.

This setting is only applicable for the 'Video' input source Providing this setting for 'Photo' will result in a
settings validation failure.

Allowed values range is [0.0, 1.0].

Defaults to '0.02f' for `Video` mode (recommended).

###### Default

```ts
0.02
```

###### inputImageReturnEnabled

> **inputImageReturnEnabled**: `boolean`

Indicates whether input images should be returned in the result.

Save the input images at the moment of the data extraction or timeout. This significantly increases memory
consumption. The scanning performance is not affected.

###### Default

```ts
false
```

###### inputImageSelectionStrategy

> **inputImageSelectionStrategy**: [`InputImageSelectionStrategy`](../type-aliases/InputImageSelectionStrategy.md)

Represents the strategy used to select the best input image from a pool of stable input images.

Available strategies are `"single-image"`, `"optimize-for-speed"`, `"default"`, and `"optimize-for-quality"`. The
`"default"` strategy represents a trade-off between speed and quality, while `"optimize-for-speed"` and
`"optimize-for-quality"` are optimized for speed and quality respectively.

This setting is only applicable for the `Video` input image source.

###### Default

```ts
"default"
```

###### passportDataPageScanOnly

> **passportDataPageScanOnly**: `boolean`

Indicates whether only the passport data page (the page containing the MRZ) should be scanned.

If set to `false`, the scanning process will require a second page scan for certain passport types that support it.

Default value is `true`.

Note for `ScanningMode`:

- `Automatic`: Can be toggled as needed.
- `Single`: This must remain `true`. Since only one side is captured in this mode, setting this to `false` will
  result in a settings validation failure.

###### Default

```ts
true
```

###### secondSideWithNoExtractableDataSkipped

> **secondSideWithNoExtractableDataSkipped**: `boolean`

Indicates whether the back side scan should be skipped if that side supports image capture only (no MRZ, Barcode,
etc.).

Some documents have a back side that is supported for capture but contains no extractable data. These sides can be
captured only.

When `true`, processing stops after the front side for these documents. When `false`, the back side is captured
even if no data is extracted.

Default value is `true`.

Note for `ScanningMode`:

- `Automatic`: Can be toggled as needed to optimize the flow.
- `Single`: This must remain `true`. Since only one side is captured in this mode, setting this to `false` will
  result in a settings validation failure.

###### Default

```ts
true
```

###### signatureImageExtractionEnabled

> **signatureImageExtractionEnabled**: `boolean`

Enables the extraction of the document's signature image.

If signature image is present on the document, an extraction becomes mandatory for supported documents. The
requirement for its presence is determined by document rules.

For unsupported documents, the signature image is searched on the whole document and its presence is optional.

###### Default

```ts
false
```

###### signatureImagePresenceMandatory

> **signatureImagePresenceMandatory**: `boolean`

If set to true, signature image presence will be mandatory for the scanned document.

The only side in `Single` scanning mode, or the back side in `Automatic` scanning mode, fails with
`image-return-failed` until a side produces a signature image. A supported document without signature rules can't
be scanned with this setting.

Requires `signatureImageExtractionEnabled`.

###### Default

```ts
false
```

###### tiltSensitivityLevel

> **tiltSensitivityLevel**: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md)

The sensitivity of allowed detected tilt of the document in the image.

Defines the severity of allowed detected tilt of the document in the image, as defined in `SensitivityLevel`.
Values range from `Off` (detection NotAvailable) to higher sensitivity levels of allowed tilt. Low – less sensitive
to tilt. High – highly sensitive to tilt.

###### Default

```ts
"mid"
```

###### unsupportedDocumentsAllowed

> **unsupportedDocumentsAllowed**: `boolean`

Enables the scanning and processing of unsupported document types.

A document is considered unsupported if its classification result is `OTHER`.

###### Default

```ts
false
```

***

`null`

###### scanningSettings.maxAllowedMismatchesPerField

> **maxAllowedMismatchesPerField**: `number`

The maximum allowed mismatches per field during data matching.

Configures the maximum number of characters per field that can be inconsistent during data matching. By default, no
mismatches are allowed.

###### scanningSettings.mrzModule

> **mrzModule**: [`MrzModuleSettings`](../type-aliases/MrzModuleSettings.md) \| `null`

Settings for the MRZ (Machine Readable Zone) extraction module.

This module is dedicated to the detection and parsing of machine-readable zone typically found on passports, visas,
and identity cards.

If Mrz is present on the document, an extraction becomes mandatory if supported.

For supported documents, the requirement for its presence is determined by document rules. For unsupported
documents, presence is optional.

This setting requires document capture module to be enabled. Disabling document document capture module will result
in a settings validation failure.

###### scanningSettings.vizModule

> **vizModule**: \{ `characterValidationEnabled`: `boolean`; `presenceMandatory`: `boolean`; `resultAggregationEnabled?`: `boolean`; \} \| `null`

###### Union Members

###### Type Literal

\{ `characterValidationEnabled`: `boolean`; `presenceMandatory`: `boolean`; `resultAggregationEnabled?`: `boolean`; \}

###### characterValidationEnabled

> **characterValidationEnabled**: `boolean`

Indicates whether character validation is enabled.

Allow only results containing expected characters for a given field. Each field is validated against a set of
rules. All fields have to be successfully validated in order to successfully scan a document. Setting is used to
improve scanning accuracy.

If set to `true`, when an invalid character is detected `ProcessingStatus::InvalidCharactersFound` is returned.

###### Default

```ts
true
```

###### presenceMandatory

> **presenceMandatory**: `boolean`

If set to true, Viz presence becomes mandatory for the scanned document.

For Single ScanningMode, the Viz must be present on the scanned side. Only the front side of supported documents
can be scanned. For Automatic ScanningMode, this setting won't affect the default behaviour; front side must be
scanned first followed by the back side.

In case of a timeout and advancement to the next step in the scanning flow, if a Viz was not extracted fully from a
front side, we'll proceed to extract Viz from the back side, if present.

###### Default

```ts
false
```

###### resultAggregationEnabled?

> `optional` **resultAggregationEnabled?**: `boolean`

Indicates whether the aggregation of data from multiple input images is enabled.

Disabling this setting will yield higher-quality captured images, but it may slow down the scanning process due to
the additional effort required to find the optimal image.

Enabling this setting will simplify the extraction process, but the extracted data will be aggregated from multiple
images instead of being sourced from a single image.

This setting is only applicable to the 'Video' input source. For 'Video', it defaults to 'true'. Providing this
setting for a 'Photo' source will result in a settings validation failure.

###### Default

```ts
true for 'Video' input source, false for 'Photo' input source
```

***

`null`

***

### buildStandaloneBarcodeSettings()

> **buildStandaloneBarcodeSettings**(): `object`

#### Returns

##### inputImageSource

> **inputImageSource**: [`InputImageSource`](../type-aliases/InputImageSource.md)

The type of image source for the scanning session.

Defines whether the images are sourced from a video stream or a single photo, as defined by `InputImageSource`. The
default is set to `video` for real-time scanning through a camera feed.

- `video` - Uses continuous camera feed for scanning
- `photo` - Uses a single captured photo for scanning

###### Default Value

`video`

##### scanningMode

> **scanningMode**: [`ScanningMode`](../type-aliases/ScanningMode.md)

The scanning mode to be used during the scanning session.

Specifies whether the scanning is for a single side of a document or multiple sides, as defined in `ScanningMode`.
The default is set to `automatic`, which automatically determines the number of sides to scan based on the detected
document type.

- `automatic` - Automatically determines required sides
- `single` - Scans only one side

###### Default Value

`automatic`

##### scanningSettings

> **scanningSettings**: `object`

###### scanningSettings.barcodeModule

> **barcodeModule**: [`BarcodeModuleSettings`](../type-aliases/BarcodeModuleSettings.md) \| `null`

Settings for the barcode extraction module.

This module manages the detection and data extraction from various 1D and 2D barcode formats (such as PDF417, QR
codes, and various retail codes).

If barcode is present on the document, an extraction becomes mandatory if supported.

For supported documents, the requirement for its presence is determined by document rules. For unsupported
documents, presence is optional.

This setting can function independently of document capture module. If enabled and document capture module is
disabled session will be set to extract barcode immediately at the initialization.

###### scanningSettings.documentCaptureModule

> **documentCaptureModule**: \{ `blurSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `cropType`: [`InputImageCropType`](../type-aliases/InputImageCropType.md); `documentImageReturnEnabled`: `boolean`; `dotsPerInch`: `number`; `extensionFactor`: `number`; `faceImageExtractionEnabled`: `boolean`; `faceImagePresenceMandatory`: `boolean`; `glareSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `imageWithBlurRejected?`: `boolean`; `imageWithGlareRejected?`: `boolean`; `imageWithHandOcclusionRejected?`: `boolean`; `imageWithPoorLightingRejected`: `boolean`; `inputImageMargin?`: `number`; `inputImageReturnEnabled`: `boolean`; `inputImageSelectionStrategy`: [`InputImageSelectionStrategy`](../type-aliases/InputImageSelectionStrategy.md); `passportDataPageScanOnly`: `boolean`; `secondSideWithNoExtractableDataSkipped`: `boolean`; `signatureImageExtractionEnabled`: `boolean`; `signatureImagePresenceMandatory`: `boolean`; `tiltSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `unsupportedDocumentsAllowed`: `boolean`; \} \| `null`

###### Union Members

###### Type Literal

\{ `blurSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `cropType`: [`InputImageCropType`](../type-aliases/InputImageCropType.md); `documentImageReturnEnabled`: `boolean`; `dotsPerInch`: `number`; `extensionFactor`: `number`; `faceImageExtractionEnabled`: `boolean`; `faceImagePresenceMandatory`: `boolean`; `glareSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `imageWithBlurRejected?`: `boolean`; `imageWithGlareRejected?`: `boolean`; `imageWithHandOcclusionRejected?`: `boolean`; `imageWithPoorLightingRejected`: `boolean`; `inputImageMargin?`: `number`; `inputImageReturnEnabled`: `boolean`; `inputImageSelectionStrategy`: [`InputImageSelectionStrategy`](../type-aliases/InputImageSelectionStrategy.md); `passportDataPageScanOnly`: `boolean`; `secondSideWithNoExtractableDataSkipped`: `boolean`; `signatureImageExtractionEnabled`: `boolean`; `signatureImagePresenceMandatory`: `boolean`; `tiltSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `unsupportedDocumentsAllowed`: `boolean`; \}

###### blurSensitivityLevel

> **blurSensitivityLevel**: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md)

The sensitivity of blur detection in the document image.

Defines the severity of blur detected in the document image, as defined in `SensitivityLevel`. Values range from
`Off` (detection NotAvailable) to higher sensitivity levels of blur detection. Low – less sensitive to blur; if
something is detected as blur, it is almost certainly actual blur, but some amount of blur may not be detected at
all. High – highly sensitive to blur; it may detect as blur even something that only resembles blur.

###### Default

```ts
"mid"
```

###### cropType

> **cropType**: [`InputImageCropType`](../type-aliases/InputImageCropType.md)

Specifies whether the input image is already cropped, likely cropped, or not cropped.

When set to `"cropped"`, the input image must consist solely of the already cropped and corrected document.

When set to `"unknown"`, the recognizer first attempts extraction as if the image is cropped, then falls back to
the regular localization pipeline if extraction fails.

`"cropped"` and `"unknown"` are applicable only to `Photo` sources and will cause a validation error for `Video`.

###### Default

```ts
"not-cropped"
```

###### documentImageReturnEnabled

> **documentImageReturnEnabled**: `boolean`

Indicates whether the document image should be returned.

###### Default

```ts
false
```

###### dotsPerInch

> **dotsPerInch**: `number`

The DPI value for the cropped document, face and signature image.

Allowed values range is [100, 400].

###### Default

```ts
250
```

###### extensionFactor

> **extensionFactor**: `number`

The extension factor for the cropped document image. Applicable only to document images.

Allowed values range is [0.0, 1.0].

###### Default

```ts
0.0
```

###### faceImageExtractionEnabled

> **faceImageExtractionEnabled**: `boolean`

Enables the extraction of the document's face image.

If face image is present on the document, an extraction becomes mandatory for supported documents. The requirement
for its presence is determined by document rules.

For unsupported documents, presence is optional.

###### Default

```ts
false
```

###### faceImagePresenceMandatory

> **faceImagePresenceMandatory**: `boolean`

If set to true, face image presence will be mandatory for the scanned document.

For `Automatic` scanning mode, document side with the face image must be scanned first.

In case of a timeout and advancement to the next step in the scanning flow, if a face image is detected on the
scanned side but cannot be extracted, the presence requirement is considered fulfilled. As a result, face image
extraction will no longer be a requirement to complete the scan on next side.

###### Default

```ts
false
```

###### glareSensitivityLevel

> **glareSensitivityLevel**: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md)

The sensitivity of glare detection in the document image.

Defines the severity of glare detected in the document image, as defined in `SensitivityLevel`. Values range from
`Off` (detection NotAvailable) to higher sensitivity levels of glare detection. Low – less sensitive to glare; if
something is detected as glare, it is almost certainly actual glare, but some amount of glare may not be detected
at all. High – highly sensitive to glare; it may detect as glare even something that only resembles glare.

###### Default

```ts
"mid"
```

###### imageWithBlurRejected?

> `optional` **imageWithBlurRejected?**: `boolean`

Indicates whether images with detected blur should be rejected.

A value of `true` means images with detected blur will be excluded from further processing. If glare is detected,
`ProcessingStatus` will be `ImagePreprocessingFailed`.

A value of `false` means images will be processed even if blur is detected, and the blur status will be reported in
the `ProcessResult`.

Default behavior depends on `blurSensitivityLevel`:

- `Low`, `Mid`, `High`: Defaults to `true`.
- `Off`: Defaults to `false`. This setting is not applicable if sensitivity level is `Off` and setting it to `true`
  will result in a settings validation failure.

###### Default

```ts
true
```

###### imageWithGlareRejected?

> `optional` **imageWithGlareRejected?**: `boolean`

Indicates whether images with detected glare should be rejected.

A value of `true` means images with detected glare will be excluded from further processing. If glare is detected,
`ProcessingStatus` will be `ImagePreprocessingFailed`.

A value of `false` means images will be processed even if glare is detected, and the glare status will be reported
in the `ProcessResult`.

Default behavior depends on `glareSensitivityLevel`:

- `Low`, `Mid`, `High`: Defaults to `true`.
- `Off`: Defaults to `false`. This setting is not applicable if sensitivity level is `Off` and Setting it to `true`
  will result in a settings validation failure.

###### Default

```ts
true
```

###### imageWithHandOcclusionRejected?

> `optional` **imageWithHandOcclusionRejected?**: `boolean`

Indicates whether images occluded by hand should be rejected.

When set to `true`, images where a hand is detected covering parts of the document will be excluded from further
processing. If occlusion is detected, `ProcessingStatus` will be `ImagePreprocessingFailed` and hand occlusion
status will be reported in the `ProcessResult`.

Default behavior depends on `cropType`:

- `"cropped"`: Defaults to `false`. This setting is not applicable. Setting this to `true` while `cropType` is
  `"cropped"` will result in a settings validation failure.
- `"not-cropped"` and `"unknown"`: Defaults to `true`. Images with hand occlusion are rejected.

###### Default

```ts
true
```

###### imageWithPoorLightingRejected

> **imageWithPoorLightingRejected**: `boolean`

Indicates whether images with poor lighting conditions should be rejected.

Poor lighting conditions are represented as either `TooBright` or `TooDark` document images, as defined in the
`ImageAnalysisLightingStatus` type.

A value of `true` means images with poor lighting conditions will be excluded from further processing to prevent
images with inadequate lighting from being used.

If poor light conditions are detected, `ProcessingStatus` will be `ImagePreprocessingFailed` and lighting status
will be reported in the `ProcessResult`.

###### Default

```ts
true
```

###### inputImageMargin?

> `optional` **inputImageMargin?**: `number`

Defines the minimum required margin between the document and the edge of the input image, expressed as a percentage
of the image dimensions.

This setting ensures compliance with regulations in certain countries that mandate documents be stored with
adequate visual margins.

This setting is only applicable for the 'Video' input source Providing this setting for 'Photo' will result in a
settings validation failure.

Allowed values range is [0.0, 1.0].

Defaults to '0.02f' for `Video` mode (recommended).

###### Default

```ts
0.02
```

###### inputImageReturnEnabled

> **inputImageReturnEnabled**: `boolean`

Indicates whether input images should be returned in the result.

Save the input images at the moment of the data extraction or timeout. This significantly increases memory
consumption. The scanning performance is not affected.

###### Default

```ts
false
```

###### inputImageSelectionStrategy

> **inputImageSelectionStrategy**: [`InputImageSelectionStrategy`](../type-aliases/InputImageSelectionStrategy.md)

Represents the strategy used to select the best input image from a pool of stable input images.

Available strategies are `"single-image"`, `"optimize-for-speed"`, `"default"`, and `"optimize-for-quality"`. The
`"default"` strategy represents a trade-off between speed and quality, while `"optimize-for-speed"` and
`"optimize-for-quality"` are optimized for speed and quality respectively.

This setting is only applicable for the `Video` input image source.

###### Default

```ts
"default"
```

###### passportDataPageScanOnly

> **passportDataPageScanOnly**: `boolean`

Indicates whether only the passport data page (the page containing the MRZ) should be scanned.

If set to `false`, the scanning process will require a second page scan for certain passport types that support it.

Default value is `true`.

Note for `ScanningMode`:

- `Automatic`: Can be toggled as needed.
- `Single`: This must remain `true`. Since only one side is captured in this mode, setting this to `false` will
  result in a settings validation failure.

###### Default

```ts
true
```

###### secondSideWithNoExtractableDataSkipped

> **secondSideWithNoExtractableDataSkipped**: `boolean`

Indicates whether the back side scan should be skipped if that side supports image capture only (no MRZ, Barcode,
etc.).

Some documents have a back side that is supported for capture but contains no extractable data. These sides can be
captured only.

When `true`, processing stops after the front side for these documents. When `false`, the back side is captured
even if no data is extracted.

Default value is `true`.

Note for `ScanningMode`:

- `Automatic`: Can be toggled as needed to optimize the flow.
- `Single`: This must remain `true`. Since only one side is captured in this mode, setting this to `false` will
  result in a settings validation failure.

###### Default

```ts
true
```

###### signatureImageExtractionEnabled

> **signatureImageExtractionEnabled**: `boolean`

Enables the extraction of the document's signature image.

If signature image is present on the document, an extraction becomes mandatory for supported documents. The
requirement for its presence is determined by document rules.

For unsupported documents, the signature image is searched on the whole document and its presence is optional.

###### Default

```ts
false
```

###### signatureImagePresenceMandatory

> **signatureImagePresenceMandatory**: `boolean`

If set to true, signature image presence will be mandatory for the scanned document.

The only side in `Single` scanning mode, or the back side in `Automatic` scanning mode, fails with
`image-return-failed` until a side produces a signature image. A supported document without signature rules can't
be scanned with this setting.

Requires `signatureImageExtractionEnabled`.

###### Default

```ts
false
```

###### tiltSensitivityLevel

> **tiltSensitivityLevel**: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md)

The sensitivity of allowed detected tilt of the document in the image.

Defines the severity of allowed detected tilt of the document in the image, as defined in `SensitivityLevel`.
Values range from `Off` (detection NotAvailable) to higher sensitivity levels of allowed tilt. Low – less sensitive
to tilt. High – highly sensitive to tilt.

###### Default

```ts
"mid"
```

###### unsupportedDocumentsAllowed

> **unsupportedDocumentsAllowed**: `boolean`

Enables the scanning and processing of unsupported document types.

A document is considered unsupported if its classification result is `OTHER`.

###### Default

```ts
false
```

***

`null`

###### scanningSettings.maxAllowedMismatchesPerField

> **maxAllowedMismatchesPerField**: `number`

The maximum allowed mismatches per field during data matching.

Configures the maximum number of characters per field that can be inconsistent during data matching. By default, no
mismatches are allowed.

###### scanningSettings.mrzModule

> **mrzModule**: [`MrzModuleSettings`](../type-aliases/MrzModuleSettings.md) \| `null`

Settings for the MRZ (Machine Readable Zone) extraction module.

This module is dedicated to the detection and parsing of machine-readable zone typically found on passports, visas,
and identity cards.

If Mrz is present on the document, an extraction becomes mandatory if supported.

For supported documents, the requirement for its presence is determined by document rules. For unsupported
documents, presence is optional.

This setting requires document capture module to be enabled. Disabling document document capture module will result
in a settings validation failure.

###### scanningSettings.vizModule

> **vizModule**: \{ `characterValidationEnabled`: `boolean`; `presenceMandatory`: `boolean`; `resultAggregationEnabled?`: `boolean`; \} \| `null`

###### Union Members

###### Type Literal

\{ `characterValidationEnabled`: `boolean`; `presenceMandatory`: `boolean`; `resultAggregationEnabled?`: `boolean`; \}

###### characterValidationEnabled

> **characterValidationEnabled**: `boolean`

Indicates whether character validation is enabled.

Allow only results containing expected characters for a given field. Each field is validated against a set of
rules. All fields have to be successfully validated in order to successfully scan a document. Setting is used to
improve scanning accuracy.

If set to `true`, when an invalid character is detected `ProcessingStatus::InvalidCharactersFound` is returned.

###### Default

```ts
true
```

###### presenceMandatory

> **presenceMandatory**: `boolean`

If set to true, Viz presence becomes mandatory for the scanned document.

For Single ScanningMode, the Viz must be present on the scanned side. Only the front side of supported documents
can be scanned. For Automatic ScanningMode, this setting won't affect the default behaviour; front side must be
scanned first followed by the back side.

In case of a timeout and advancement to the next step in the scanning flow, if a Viz was not extracted fully from a
front side, we'll proceed to extract Viz from the back side, if present.

###### Default

```ts
false
```

###### resultAggregationEnabled?

> `optional` **resultAggregationEnabled?**: `boolean`

Indicates whether the aggregation of data from multiple input images is enabled.

Disabling this setting will yield higher-quality captured images, but it may slow down the scanning process due to
the additional effort required to find the optimal image.

Enabling this setting will simplify the extraction process, but the extracted data will be aggregated from multiple
images instead of being sourced from a single image.

This setting is only applicable to the 'Video' input source. For 'Video', it defaults to 'true'. Providing this
setting for a 'Photo' source will result in a settings validation failure.

###### Default

```ts
true for 'Video' input source, false for 'Photo' input source
```

***

`null`

***

### buildVerifyCaptureSettings()

> **buildVerifyCaptureSettings**(): `object`

#### Returns

##### inputImageSource

> **inputImageSource**: [`InputImageSource`](../type-aliases/InputImageSource.md)

The type of image source for the scanning session.

Defines whether the images are sourced from a video stream or a single photo, as defined by `InputImageSource`. The
default is set to `video` for real-time scanning through a camera feed.

- `video` - Uses continuous camera feed for scanning
- `photo` - Uses a single captured photo for scanning

###### Default Value

`video`

##### scanningMode

> **scanningMode**: [`ScanningMode`](../type-aliases/ScanningMode.md)

The scanning mode to be used during the scanning session.

Specifies whether the scanning is for a single side of a document or multiple sides, as defined in `ScanningMode`.
The default is set to `automatic`, which automatically determines the number of sides to scan based on the detected
document type.

- `automatic` - Automatically determines required sides
- `single` - Scans only one side

###### Default Value

`automatic`

##### scanningSettings

> **scanningSettings**: `object`

###### scanningSettings.barcodeModule

> **barcodeModule**: [`BarcodeModuleSettings`](../type-aliases/BarcodeModuleSettings.md) \| `null`

Settings for the barcode extraction module.

This module manages the detection and data extraction from various 1D and 2D barcode formats (such as PDF417, QR
codes, and various retail codes).

If barcode is present on the document, an extraction becomes mandatory if supported.

For supported documents, the requirement for its presence is determined by document rules. For unsupported
documents, presence is optional.

This setting can function independently of document capture module. If enabled and document capture module is
disabled session will be set to extract barcode immediately at the initialization.

###### scanningSettings.documentCaptureModule

> **documentCaptureModule**: \{ `blurSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `cropType`: [`InputImageCropType`](../type-aliases/InputImageCropType.md); `documentImageReturnEnabled`: `boolean`; `dotsPerInch`: `number`; `extensionFactor`: `number`; `faceImageExtractionEnabled`: `boolean`; `faceImagePresenceMandatory`: `boolean`; `glareSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `imageWithBlurRejected?`: `boolean`; `imageWithGlareRejected?`: `boolean`; `imageWithHandOcclusionRejected?`: `boolean`; `imageWithPoorLightingRejected`: `boolean`; `inputImageMargin?`: `number`; `inputImageReturnEnabled`: `boolean`; `inputImageSelectionStrategy`: [`InputImageSelectionStrategy`](../type-aliases/InputImageSelectionStrategy.md); `passportDataPageScanOnly`: `boolean`; `secondSideWithNoExtractableDataSkipped`: `boolean`; `signatureImageExtractionEnabled`: `boolean`; `signatureImagePresenceMandatory`: `boolean`; `tiltSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `unsupportedDocumentsAllowed`: `boolean`; \} \| `null`

###### Union Members

###### Type Literal

\{ `blurSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `cropType`: [`InputImageCropType`](../type-aliases/InputImageCropType.md); `documentImageReturnEnabled`: `boolean`; `dotsPerInch`: `number`; `extensionFactor`: `number`; `faceImageExtractionEnabled`: `boolean`; `faceImagePresenceMandatory`: `boolean`; `glareSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `imageWithBlurRejected?`: `boolean`; `imageWithGlareRejected?`: `boolean`; `imageWithHandOcclusionRejected?`: `boolean`; `imageWithPoorLightingRejected`: `boolean`; `inputImageMargin?`: `number`; `inputImageReturnEnabled`: `boolean`; `inputImageSelectionStrategy`: [`InputImageSelectionStrategy`](../type-aliases/InputImageSelectionStrategy.md); `passportDataPageScanOnly`: `boolean`; `secondSideWithNoExtractableDataSkipped`: `boolean`; `signatureImageExtractionEnabled`: `boolean`; `signatureImagePresenceMandatory`: `boolean`; `tiltSensitivityLevel`: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md); `unsupportedDocumentsAllowed`: `boolean`; \}

###### blurSensitivityLevel

> **blurSensitivityLevel**: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md)

The sensitivity of blur detection in the document image.

Defines the severity of blur detected in the document image, as defined in `SensitivityLevel`. Values range from
`Off` (detection NotAvailable) to higher sensitivity levels of blur detection. Low – less sensitive to blur; if
something is detected as blur, it is almost certainly actual blur, but some amount of blur may not be detected at
all. High – highly sensitive to blur; it may detect as blur even something that only resembles blur.

###### Default

```ts
"mid"
```

###### cropType

> **cropType**: [`InputImageCropType`](../type-aliases/InputImageCropType.md)

Specifies whether the input image is already cropped, likely cropped, or not cropped.

When set to `"cropped"`, the input image must consist solely of the already cropped and corrected document.

When set to `"unknown"`, the recognizer first attempts extraction as if the image is cropped, then falls back to
the regular localization pipeline if extraction fails.

`"cropped"` and `"unknown"` are applicable only to `Photo` sources and will cause a validation error for `Video`.

###### Default

```ts
"not-cropped"
```

###### documentImageReturnEnabled

> **documentImageReturnEnabled**: `boolean`

Indicates whether the document image should be returned.

###### Default

```ts
false
```

###### dotsPerInch

> **dotsPerInch**: `number`

The DPI value for the cropped document, face and signature image.

Allowed values range is [100, 400].

###### Default

```ts
250
```

###### extensionFactor

> **extensionFactor**: `number`

The extension factor for the cropped document image. Applicable only to document images.

Allowed values range is [0.0, 1.0].

###### Default

```ts
0.0
```

###### faceImageExtractionEnabled

> **faceImageExtractionEnabled**: `boolean`

Enables the extraction of the document's face image.

If face image is present on the document, an extraction becomes mandatory for supported documents. The requirement
for its presence is determined by document rules.

For unsupported documents, presence is optional.

###### Default

```ts
false
```

###### faceImagePresenceMandatory

> **faceImagePresenceMandatory**: `boolean`

If set to true, face image presence will be mandatory for the scanned document.

For `Automatic` scanning mode, document side with the face image must be scanned first.

In case of a timeout and advancement to the next step in the scanning flow, if a face image is detected on the
scanned side but cannot be extracted, the presence requirement is considered fulfilled. As a result, face image
extraction will no longer be a requirement to complete the scan on next side.

###### Default

```ts
false
```

###### glareSensitivityLevel

> **glareSensitivityLevel**: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md)

The sensitivity of glare detection in the document image.

Defines the severity of glare detected in the document image, as defined in `SensitivityLevel`. Values range from
`Off` (detection NotAvailable) to higher sensitivity levels of glare detection. Low – less sensitive to glare; if
something is detected as glare, it is almost certainly actual glare, but some amount of glare may not be detected
at all. High – highly sensitive to glare; it may detect as glare even something that only resembles glare.

###### Default

```ts
"mid"
```

###### imageWithBlurRejected?

> `optional` **imageWithBlurRejected?**: `boolean`

Indicates whether images with detected blur should be rejected.

A value of `true` means images with detected blur will be excluded from further processing. If glare is detected,
`ProcessingStatus` will be `ImagePreprocessingFailed`.

A value of `false` means images will be processed even if blur is detected, and the blur status will be reported in
the `ProcessResult`.

Default behavior depends on `blurSensitivityLevel`:

- `Low`, `Mid`, `High`: Defaults to `true`.
- `Off`: Defaults to `false`. This setting is not applicable if sensitivity level is `Off` and setting it to `true`
  will result in a settings validation failure.

###### Default

```ts
true
```

###### imageWithGlareRejected?

> `optional` **imageWithGlareRejected?**: `boolean`

Indicates whether images with detected glare should be rejected.

A value of `true` means images with detected glare will be excluded from further processing. If glare is detected,
`ProcessingStatus` will be `ImagePreprocessingFailed`.

A value of `false` means images will be processed even if glare is detected, and the glare status will be reported
in the `ProcessResult`.

Default behavior depends on `glareSensitivityLevel`:

- `Low`, `Mid`, `High`: Defaults to `true`.
- `Off`: Defaults to `false`. This setting is not applicable if sensitivity level is `Off` and Setting it to `true`
  will result in a settings validation failure.

###### Default

```ts
true
```

###### imageWithHandOcclusionRejected?

> `optional` **imageWithHandOcclusionRejected?**: `boolean`

Indicates whether images occluded by hand should be rejected.

When set to `true`, images where a hand is detected covering parts of the document will be excluded from further
processing. If occlusion is detected, `ProcessingStatus` will be `ImagePreprocessingFailed` and hand occlusion
status will be reported in the `ProcessResult`.

Default behavior depends on `cropType`:

- `"cropped"`: Defaults to `false`. This setting is not applicable. Setting this to `true` while `cropType` is
  `"cropped"` will result in a settings validation failure.
- `"not-cropped"` and `"unknown"`: Defaults to `true`. Images with hand occlusion are rejected.

###### Default

```ts
true
```

###### imageWithPoorLightingRejected

> **imageWithPoorLightingRejected**: `boolean`

Indicates whether images with poor lighting conditions should be rejected.

Poor lighting conditions are represented as either `TooBright` or `TooDark` document images, as defined in the
`ImageAnalysisLightingStatus` type.

A value of `true` means images with poor lighting conditions will be excluded from further processing to prevent
images with inadequate lighting from being used.

If poor light conditions are detected, `ProcessingStatus` will be `ImagePreprocessingFailed` and lighting status
will be reported in the `ProcessResult`.

###### Default

```ts
true
```

###### inputImageMargin?

> `optional` **inputImageMargin?**: `number`

Defines the minimum required margin between the document and the edge of the input image, expressed as a percentage
of the image dimensions.

This setting ensures compliance with regulations in certain countries that mandate documents be stored with
adequate visual margins.

This setting is only applicable for the 'Video' input source Providing this setting for 'Photo' will result in a
settings validation failure.

Allowed values range is [0.0, 1.0].

Defaults to '0.02f' for `Video` mode (recommended).

###### Default

```ts
0.02
```

###### inputImageReturnEnabled

> **inputImageReturnEnabled**: `boolean`

Indicates whether input images should be returned in the result.

Save the input images at the moment of the data extraction or timeout. This significantly increases memory
consumption. The scanning performance is not affected.

###### Default

```ts
false
```

###### inputImageSelectionStrategy

> **inputImageSelectionStrategy**: [`InputImageSelectionStrategy`](../type-aliases/InputImageSelectionStrategy.md)

Represents the strategy used to select the best input image from a pool of stable input images.

Available strategies are `"single-image"`, `"optimize-for-speed"`, `"default"`, and `"optimize-for-quality"`. The
`"default"` strategy represents a trade-off between speed and quality, while `"optimize-for-speed"` and
`"optimize-for-quality"` are optimized for speed and quality respectively.

This setting is only applicable for the `Video` input image source.

###### Default

```ts
"default"
```

###### passportDataPageScanOnly

> **passportDataPageScanOnly**: `boolean`

Indicates whether only the passport data page (the page containing the MRZ) should be scanned.

If set to `false`, the scanning process will require a second page scan for certain passport types that support it.

Default value is `true`.

Note for `ScanningMode`:

- `Automatic`: Can be toggled as needed.
- `Single`: This must remain `true`. Since only one side is captured in this mode, setting this to `false` will
  result in a settings validation failure.

###### Default

```ts
true
```

###### secondSideWithNoExtractableDataSkipped

> **secondSideWithNoExtractableDataSkipped**: `boolean`

Indicates whether the back side scan should be skipped if that side supports image capture only (no MRZ, Barcode,
etc.).

Some documents have a back side that is supported for capture but contains no extractable data. These sides can be
captured only.

When `true`, processing stops after the front side for these documents. When `false`, the back side is captured
even if no data is extracted.

Default value is `true`.

Note for `ScanningMode`:

- `Automatic`: Can be toggled as needed to optimize the flow.
- `Single`: This must remain `true`. Since only one side is captured in this mode, setting this to `false` will
  result in a settings validation failure.

###### Default

```ts
true
```

###### signatureImageExtractionEnabled

> **signatureImageExtractionEnabled**: `boolean`

Enables the extraction of the document's signature image.

If signature image is present on the document, an extraction becomes mandatory for supported documents. The
requirement for its presence is determined by document rules.

For unsupported documents, the signature image is searched on the whole document and its presence is optional.

###### Default

```ts
false
```

###### signatureImagePresenceMandatory

> **signatureImagePresenceMandatory**: `boolean`

If set to true, signature image presence will be mandatory for the scanned document.

The only side in `Single` scanning mode, or the back side in `Automatic` scanning mode, fails with
`image-return-failed` until a side produces a signature image. A supported document without signature rules can't
be scanned with this setting.

Requires `signatureImageExtractionEnabled`.

###### Default

```ts
false
```

###### tiltSensitivityLevel

> **tiltSensitivityLevel**: [`SensitivityLevel`](../type-aliases/SensitivityLevel.md)

The sensitivity of allowed detected tilt of the document in the image.

Defines the severity of allowed detected tilt of the document in the image, as defined in `SensitivityLevel`.
Values range from `Off` (detection NotAvailable) to higher sensitivity levels of allowed tilt. Low – less sensitive
to tilt. High – highly sensitive to tilt.

###### Default

```ts
"mid"
```

###### unsupportedDocumentsAllowed

> **unsupportedDocumentsAllowed**: `boolean`

Enables the scanning and processing of unsupported document types.

A document is considered unsupported if its classification result is `OTHER`.

###### Default

```ts
false
```

***

`null`

###### scanningSettings.maxAllowedMismatchesPerField

> **maxAllowedMismatchesPerField**: `number`

The maximum allowed mismatches per field during data matching.

Configures the maximum number of characters per field that can be inconsistent during data matching. By default, no
mismatches are allowed.

###### scanningSettings.mrzModule

> **mrzModule**: [`MrzModuleSettings`](../type-aliases/MrzModuleSettings.md) \| `null`

Settings for the MRZ (Machine Readable Zone) extraction module.

This module is dedicated to the detection and parsing of machine-readable zone typically found on passports, visas,
and identity cards.

If Mrz is present on the document, an extraction becomes mandatory if supported.

For supported documents, the requirement for its presence is determined by document rules. For unsupported
documents, presence is optional.

This setting requires document capture module to be enabled. Disabling document document capture module will result
in a settings validation failure.

###### scanningSettings.vizModule

> **vizModule**: \{ `characterValidationEnabled`: `boolean`; `presenceMandatory`: `boolean`; `resultAggregationEnabled?`: `boolean`; \} \| `null`

###### Union Members

###### Type Literal

\{ `characterValidationEnabled`: `boolean`; `presenceMandatory`: `boolean`; `resultAggregationEnabled?`: `boolean`; \}

###### characterValidationEnabled

> **characterValidationEnabled**: `boolean`

Indicates whether character validation is enabled.

Allow only results containing expected characters for a given field. Each field is validated against a set of
rules. All fields have to be successfully validated in order to successfully scan a document. Setting is used to
improve scanning accuracy.

If set to `true`, when an invalid character is detected `ProcessingStatus::InvalidCharactersFound` is returned.

###### Default

```ts
true
```

###### presenceMandatory

> **presenceMandatory**: `boolean`

If set to true, Viz presence becomes mandatory for the scanned document.

For Single ScanningMode, the Viz must be present on the scanned side. Only the front side of supported documents
can be scanned. For Automatic ScanningMode, this setting won't affect the default behaviour; front side must be
scanned first followed by the back side.

In case of a timeout and advancement to the next step in the scanning flow, if a Viz was not extracted fully from a
front side, we'll proceed to extract Viz from the back side, if present.

###### Default

```ts
false
```

###### resultAggregationEnabled?

> `optional` **resultAggregationEnabled?**: `boolean`

Indicates whether the aggregation of data from multiple input images is enabled.

Disabling this setting will yield higher-quality captured images, but it may slow down the scanning process due to
the additional effort required to find the optimal image.

Enabling this setting will simplify the extraction process, but the extracted data will be aggregated from multiple
images instead of being sourced from a single image.

This setting is only applicable to the 'Video' input source. For 'Video', it defaults to 'true'. Providing this
setting for a 'Photo' source will result in a settings validation failure.

###### Default

```ts
true for 'Video' input source, false for 'Photo' input source
```

***

`null`
