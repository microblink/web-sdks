/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { PartialScanningSettingsInput } from "@microblink/blinkid-wasm";
import type { BlinkIdModelPack, BlinkIdModelPackIndex } from "@microblink/blinkid-wasm/model-packs.json";
import {
  blinkIdModuleNames,
  blinkIdModuleSelectionError,
  type BlinkIdModuleSelection,
} from "@microblink/blinkid-wasm/module-sets";

import { namedError } from "./utils";

export type { BlinkIdModuleSelection };

const selectionError = (message: string) => namedError("BlinkIdModuleSelectionError", message);

/**
 * Plans what the scanning settings need from the pack index: the model pack and the OTA databases. Throws for
 * selections core rejects and for selections without a configuration in the index, before anything is fetched.
 */
export function planBlinkIdModelPack(
  scanningSettings: PartialScanningSettingsInput | undefined,
  packIndex: BlinkIdModelPackIndex,
): { otaFilenames: string[]; pack: BlinkIdModelPack | undefined } {
  if (packIndex.schemaVersion !== 2) {
    throw new Error(`Unsupported BlinkID model pack index schemaVersion ${packIndex.schemaVersion}`);
  }

  const modules = blinkIdModuleNames(resolveBlinkIdModules(scanningSettings));
  const configuration = packIndex.configurations.find((candidate) => candidate.modules.join() === modules.join());
  if (!configuration) {
    throw selectionError(`No BlinkID model pack for the selected modules: ${modules.join(", ")}`);
  }

  const pack = packIndex.packs.find(({ filename }) => filename === configuration.pack);
  if (configuration.pack && !pack) {
    throw selectionError(
      `BlinkID model pack ${configuration.pack} for the selected modules is missing: ${modules.join(", ")}`,
    );
  }
  return { otaFilenames: configuration.otaFilenames, pack };
}

/**
 * Port of core's `requiredModules` with the binding's defaults: a missing module key means the module's defaults and
 * `null` turns the module off. Throws like core's `ModuleResources::acquire` and session settings validation for
 * selections they reject.
 */
export function resolveBlinkIdModules(settings: PartialScanningSettingsInput | undefined): BlinkIdModuleSelection {
  const { documentCaptureModule, barcodeModule, vizModule, mrzModule } = settings ?? {};
  if (barcodeModule?.enhancedPdf417Enabled === true && barcodeModule.pdf417ScanningEnabled === false) {
    throw selectionError(
      "`barcodeModule.pdf417ScanningEnabled` must be `true` to use `barcodeModule.enhancedPdf417Enabled`",
    );
  }

  const selection = {
    documentCapture: documentCaptureModule !== null,
    faceImage: documentCaptureModule !== null && documentCaptureModule?.faceImageExtractionEnabled === true,
    signatureImage: documentCaptureModule !== null && documentCaptureModule?.signatureImageExtractionEnabled === true,
    barcode: barcodeModule !== null,
    enhancedPdf417:
      barcodeModule !== null &&
      (barcodeModule?.pdf417ScanningEnabled ?? true) &&
      (barcodeModule?.enhancedPdf417Enabled ?? true),
    viz: vizModule !== null,
  };

  const error = blinkIdModuleSelectionError(selection);
  if (error) {
    throw selectionError(error);
  }
  // Core enables MRZ unless it is `null` and rejects it at session creation without document capture.
  if (documentCaptureModule === null && mrzModule !== null) {
    throw selectionError("`documentCaptureModule` must be enabled to use `mrzModule`");
  }

  return selection;
}
