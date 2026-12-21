/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { describe, expect, it } from "vitest";

import {
  blinkIdModuleNames,
  blinkIdModuleSelectionError,
  enumerateBlinkIdModuleSelections,
  type BlinkIdModuleSelection,
} from "./moduleSets";

const none: BlinkIdModuleSelection = {
  documentCapture: false,
  faceImage: false,
  signatureImage: false,
  barcode: false,
  enhancedPdf417: false,
  viz: false,
};
const all: BlinkIdModuleSelection = {
  documentCapture: true,
  faceImage: true,
  signatureImage: true,
  barcode: true,
  enhancedPdf417: true,
  viz: true,
};

const everySelection = (): BlinkIdModuleSelection[] =>
  Array.from({ length: 64 }, (_, bits) => ({
    documentCapture: Boolean(bits & 1),
    faceImage: Boolean(bits & 2),
    signatureImage: Boolean(bits & 4),
    barcode: Boolean(bits & 8),
    enhancedPdf417: Boolean(bits & 16),
    viz: Boolean(bits & 32),
  }));

describe("module sets", () => {
  it("enumerates exactly the selections core accepts whose options have their module", () => {
    const valid = everySelection().filter(
      (s) =>
        !blinkIdModuleSelectionError(s) &&
        (!s.faceImage || s.documentCapture) &&
        (!s.signatureImage || s.documentCapture) &&
        (!s.enhancedPdf417 || s.barcode),
    );

    const selections = enumerateBlinkIdModuleSelections();

    expect(selections).toHaveLength(valid.length);
    expect(selections).toEqual(expect.arrayContaining(valid));
  });

  it("rejects invalid selections", () => {
    expect(blinkIdModuleSelectionError(none)).toBe("No modules are enabled.");
    expect(blinkIdModuleSelectionError({ ...none, viz: true, barcode: true })).toBe("VIZ needs document capture.");
    expect(blinkIdModuleSelectionError(all)).toBeUndefined();
  });

  it("names the enabled modules in selection order", () => {
    expect(blinkIdModuleNames(all)).toEqual([
      "documentCapture",
      "faceImage",
      "signatureImage",
      "barcode",
      "enhancedPdf417",
      "viz",
    ]);
    expect(blinkIdModuleNames({ ...none, viz: true, documentCapture: true })).toEqual(["documentCapture", "viz"]);
  });
});
