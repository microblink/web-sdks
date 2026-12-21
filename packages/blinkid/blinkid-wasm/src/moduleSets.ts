/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

export type BlinkIdModuleSelection = {
  documentCapture: boolean;
  faceImage: boolean;
  signatureImage: boolean;
  barcode: boolean;
  enhancedPdf417: boolean;
  viz: boolean;
};

/** The message core's `ModuleResources::acquire` rejects the selection with, if it does. */
export function blinkIdModuleSelectionError(selection: BlinkIdModuleSelection): string | undefined {
  if (!selection.documentCapture && !selection.barcode && !selection.viz) {
    return "No modules are enabled.";
  }
  if (selection.viz && !selection.documentCapture) {
    return "VIZ needs document capture.";
  }
  return undefined;
}

/** Every valid selection: face and signature images need document capture and enhanced PDF417 needs the barcode module. */
export function enumerateBlinkIdModuleSelections(): BlinkIdModuleSelection[] {
  const bools = [false, true];
  const selections: BlinkIdModuleSelection[] = [];
  for (const documentCapture of bools) {
    for (const faceImage of documentCapture ? bools : [false]) {
      for (const signatureImage of documentCapture ? bools : [false]) {
        for (const barcode of bools) {
          for (const enhancedPdf417 of barcode ? bools : [false]) {
            for (const viz of bools) {
              const selection = { documentCapture, faceImage, signatureImage, barcode, enhancedPdf417, viz };
              if (!blinkIdModuleSelectionError(selection)) {
                selections.push(selection);
              }
            }
          }
        }
      }
    }
  }
  return selections;
}

/** The enabled modules and options, in `BlinkIdModuleSelection` order; the pack index names configurations by them. */
export function blinkIdModuleNames(selection: BlinkIdModuleSelection): (keyof BlinkIdModuleSelection)[] {
  return (Object.keys(selection) as (keyof BlinkIdModuleSelection)[]).filter((name) => selection[name]);
}
