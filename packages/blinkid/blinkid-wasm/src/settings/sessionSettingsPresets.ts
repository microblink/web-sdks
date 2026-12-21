/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

/**
 * The session settings presets, ported from Core Identity's `ScanningUseCase.cpp`. They need no Wasm, so the planned
 * scanning settings, and with them the modules to download, are known before the SDK loads.
 */

import type { OverrideProperties, SetOptional } from "type-fest";

import type { BlinkIdSessionSettings } from "../session";
import type { DocumentCaptureModuleSettings, ScanningSettings, VizModuleSettings } from "./ScanningSettings";
import type {
  DocumentPhotoUseCase,
  DocumentScenario,
  DocumentVideoUseCase,
  PhotoQualityProfile,
  VideoQualityProfile,
} from "./ScanningUseCase";

/**
 * Scanning settings as the presets build them. As in Core Identity, the fields the SDK resolves when the session starts
 * are `undefined` unless the preset sets them, and modules a preset doesn't use are `null`.
 */
export type PresetScanningSettings = OverrideProperties<
  ScanningSettings,
  {
    documentCaptureModule: SetOptional<
      DocumentCaptureModuleSettings,
      "inputImageMargin" | "imageWithBlurRejected" | "imageWithGlareRejected" | "imageWithHandOcclusionRejected"
    > | null;
    vizModule: SetOptional<VizModuleSettings, "resultAggregationEnabled"> | null;
  }
>;

/** Session settings as the presets build them. See `PresetScanningSettings`. */
export type PresetSessionSettings = OverrideProperties<
  BlinkIdSessionSettings,
  { scanningSettings: PresetScanningSettings }
>;

/** Core Identity's default session settings. Fields core leaves unset are left out. */
export function createDefaultSessionSettings(): PresetSessionSettings {
  return {
    inputImageSource: "video",
    scanningMode: "automatic",
    scanningSettings: {
      // Core leaves inputImageMargin and the blur, glare and hand occlusion rejections unset.
      documentCaptureModule: {
        cropType: "not-cropped",
        unsupportedDocumentsAllowed: false,
        secondSideWithNoExtractableDataSkipped: true,
        passportDataPageScanOnly: true,
        faceImageExtractionEnabled: false,
        faceImagePresenceMandatory: false,
        signatureImageExtractionEnabled: false,
        signatureImagePresenceMandatory: false,
        inputImageReturnEnabled: false,
        documentImageReturnEnabled: false,
        dotsPerInch: 250,
        extensionFactor: 0,
        blurSensitivityLevel: "mid",
        glareSensitivityLevel: "mid",
        tiltSensitivityLevel: "mid",
        imageWithPoorLightingRejected: true,
        inputImageSelectionStrategy: "balanced",
      },
      barcodeModule: {
        presenceMandatory: false,
        barcodeImageReturnEnabled: false,
        pdf417ScanningEnabled: true,
        qrScanningEnabled: true,
        upceScanningEnabled: false,
        upcaScanningEnabled: false,
        code128ScanningEnabled: false,
        code39ScanningEnabled: false,
        ean8ScanningEnabled: false,
        ean13ScanningEnabled: false,
        itfScanningEnabled: false,
        dataMatrixScanningEnabled: false,
        aztecScanningEnabled: false,
      },
      mrzModule: { presenceMandatory: false },
      // Core leaves resultAggregationEnabled unset.
      vizModule: {
        presenceMandatory: false,
        characterValidationEnabled: true,
      },
      maxAllowedMismatchesPerField: 0,
    },
  };
}

function applyDocumentScenario(settings: PresetSessionSettings, scenario: DocumentScenario) {
  const modules = settings.scanningSettings;
  switch (scenario) {
    case "general":
      break;
    case "mrz-mandatory":
      settings.scanningMode = "automatic";
      modules.mrzModule!.presenceMandatory = true;
      break;
    case "mrz-only":
      settings.scanningMode = "single";
      modules.vizModule = null;
      modules.barcodeModule = null;
      modules.mrzModule!.presenceMandatory = true;
      break;
    case "barcode-only":
      settings.scanningMode = "single";
      modules.vizModule = null;
      modules.mrzModule = null;
      modules.barcodeModule!.presenceMandatory = true;
      break;
  }
}

function applyVideoQualityProfile(
  { documentCaptureModule, vizModule }: PresetScanningSettings,
  quality: VideoQualityProfile,
) {
  const capture = documentCaptureModule!;
  switch (quality) {
    case "balanced":
      break;
    case "high-speed":
      Object.assign(capture, {
        inputImageSelectionStrategy: "optimize-for-speed",
        blurSensitivityLevel: "low",
        glareSensitivityLevel: "low",
        tiltSensitivityLevel: "low",
      } satisfies Partial<DocumentCaptureModuleSettings>);
      break;
    case "high-accuracy":
      Object.assign(capture, {
        inputImageSelectionStrategy: "optimize-for-quality",
        dotsPerInch: 400,
        blurSensitivityLevel: "high",
        glareSensitivityLevel: "high",
        tiltSensitivityLevel: "high",
        faceImageExtractionEnabled: true,
        faceImagePresenceMandatory: true,
      } satisfies Partial<DocumentCaptureModuleSettings>);
      if (vizModule) {
        vizModule.resultAggregationEnabled = false;
      }
      break;
    case "permissive":
      Object.assign(capture, {
        inputImageSelectionStrategy: "single-image",
        glareSensitivityLevel: "low",
        blurSensitivityLevel: "low",
        tiltSensitivityLevel: "low",
        imageWithPoorLightingRejected: false,
        imageWithBlurRejected: false,
        imageWithGlareRejected: false,
        imageWithHandOcclusionRejected: false,
      } satisfies Partial<DocumentCaptureModuleSettings>);
      break;
  }
}

function applyPhotoQualityProfile(
  { documentCaptureModule, vizModule }: PresetScanningSettings,
  quality: PhotoQualityProfile,
) {
  const capture = documentCaptureModule!;
  switch (quality) {
    case "balanced":
      break;
    case "high-accuracy":
      Object.assign(capture, {
        dotsPerInch: 400,
        blurSensitivityLevel: "high",
        glareSensitivityLevel: "high",
        tiltSensitivityLevel: "high",
        faceImageExtractionEnabled: true,
        faceImagePresenceMandatory: true,
      } satisfies Partial<DocumentCaptureModuleSettings>);
      break;
    case "permissive":
      Object.assign(capture, {
        cropType: "unknown",
        blurSensitivityLevel: "low",
        glareSensitivityLevel: "low",
        tiltSensitivityLevel: "off",
        imageWithBlurRejected: false,
        imageWithGlareRejected: false,
        imageWithHandOcclusionRejected: false,
        imageWithPoorLightingRejected: false,
      } satisfies Partial<DocumentCaptureModuleSettings>);
      if (vizModule) {
        vizModule.characterValidationEnabled = false;
      }
      break;
  }
}

/**
 * Builds the session settings for live document scanning.
 *
 * As in Core Identity, fields the SDK resolves when the session starts are `undefined` unless the preset sets them:
 * `inputImageMargin`, `imageWithBlurRejected`, `imageWithGlareRejected`, `imageWithHandOcclusionRejected`,
 * `vizModule.resultAggregationEnabled` and `barcodeModule.enhancedPdf417Enabled`.
 */
export function buildDocumentVideoSettings(useCase: DocumentVideoUseCase = {}): PresetSessionSettings {
  const settings = createDefaultSessionSettings();
  applyDocumentScenario(settings, useCase.scenario ?? "general");
  applyVideoQualityProfile(settings.scanningSettings, useCase.quality ?? "balanced");
  if (useCase.captureEnvironment === "stationary") {
    settings.scanningSettings.documentCaptureModule!.inputImageMargin = 0;
  }
  return settings;
}

/**
 * Builds the session settings for scanning a document photo or gallery image.
 *
 * As in Core Identity, fields the SDK resolves when the session starts are `undefined` unless the preset sets them:
 * `inputImageMargin`, `imageWithBlurRejected`, `imageWithGlareRejected`, `imageWithHandOcclusionRejected`,
 * `vizModule.resultAggregationEnabled` and `barcodeModule.enhancedPdf417Enabled`.
 */
export function buildDocumentPhotoSettings(useCase: DocumentPhotoUseCase = {}): PresetSessionSettings {
  const settings = createDefaultSessionSettings();
  settings.inputImageSource = "photo";
  applyDocumentScenario(settings, useCase.scenario ?? "general");
  applyPhotoQualityProfile(settings.scanningSettings, useCase.quality ?? "balanced");
  return settings;
}

/**
 * Builds the session settings for scanning any supported barcode without a document.
 *
 * As in Core Identity, fields the SDK resolves when the session starts are `undefined` unless the preset sets them:
 * `inputImageMargin`, `imageWithBlurRejected`, `imageWithGlareRejected`, `imageWithHandOcclusionRejected`,
 * `vizModule.resultAggregationEnabled` and `barcodeModule.enhancedPdf417Enabled`.
 */
export function buildStandaloneBarcodeSettings(): PresetSessionSettings {
  const settings = createDefaultSessionSettings();
  settings.scanningMode = "single";
  settings.scanningSettings.documentCaptureModule = null;
  settings.scanningSettings.vizModule = null;
  settings.scanningSettings.mrzModule = null;
  Object.assign(settings.scanningSettings.barcodeModule!, {
    presenceMandatory: true,
    pdf417ScanningEnabled: true,
    qrScanningEnabled: true,
    upcaScanningEnabled: true,
    upceScanningEnabled: true,
    ean8ScanningEnabled: true,
    ean13ScanningEnabled: true,
    code128ScanningEnabled: true,
    code39ScanningEnabled: true,
    itfScanningEnabled: true,
    dataMatrixScanningEnabled: true,
    aztecScanningEnabled: true,
  });
  return settings;
}

/**
 * Builds the default live document scanning settings with the face image, input image and barcode image returned.
 *
 * As in Core Identity, fields the SDK resolves when the session starts are `undefined` unless the preset sets them:
 * `inputImageMargin`, `imageWithBlurRejected`, `imageWithGlareRejected`, `imageWithHandOcclusionRejected`,
 * `vizModule.resultAggregationEnabled` and `barcodeModule.enhancedPdf417Enabled`.
 */
export function buildVerifyCaptureSettings(): PresetSessionSettings {
  const settings = buildDocumentVideoSettings();
  const { documentCaptureModule, vizModule, barcodeModule } = settings.scanningSettings;
  documentCaptureModule!.faceImageExtractionEnabled = true;
  documentCaptureModule!.inputImageReturnEnabled = true;
  vizModule!.resultAggregationEnabled = false;
  barcodeModule!.barcodeImageReturnEnabled = true;
  return settings;
}
