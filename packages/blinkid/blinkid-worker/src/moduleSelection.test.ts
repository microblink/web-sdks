/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import modelPackIndex, { type BlinkIdModelPackIndex } from "@microblink/blinkid-wasm/model-packs.json";
import { blinkIdModuleNames, enumerateBlinkIdModuleSelections } from "@microblink/blinkid-wasm/module-sets";
import { describe, expect, it } from "vitest";

import { planBlinkIdModelPack, resolveBlinkIdModules } from "./moduleSelection";

const pack = (filename: string, ...files: string[]) => ({
  filename,
  size: files.length,
  files: files.map((name, offset) => ({ filename: name, offset, size: 1 })),
});

const index: BlinkIdModelPackIndex = {
  schemaVersion: 2,
  sha256: { "capture.strop": "c", "viz.strop": "v" },
  packs: [pack("capture-viz.data", "capture.strop", "viz.strop"), pack("capture.data", "capture.strop")],
  configurations: [
    { modules: ["documentCapture", "barcode", "viz"], pack: "capture-viz.data", otaFilenames: ["k.zzip", "t.zzip"] },
    { modules: ["documentCapture"], pack: "capture.data", otaFilenames: ["k.zzip"] },
    { modules: ["barcode"], otaFilenames: ["k.zzip"] },
  ],
};

describe("resolveBlinkIdModules", () => {
  // Face and signature image extraction default to false in core, so their options are the default exceptions.
  it("default settings select every module and option", () => {
    expect(resolveBlinkIdModules(undefined)).toEqual({
      documentCapture: true,
      faceImage: false,
      signatureImage: false,
      barcode: true,
      enhancedPdf417: true,
      viz: true,
    });
  });

  it("faceImageExtractionEnabled defaults to false", () => {
    expect(resolveBlinkIdModules(undefined).faceImage).toBe(false);
  });

  it("rejects mrz-only selection as no-modules", () => {
    expect(() =>
      resolveBlinkIdModules({ documentCaptureModule: null, barcodeModule: null, vizModule: null, mrzModule: {} }),
    ).toThrow(expect.objectContaining({ name: "BlinkIdModuleSelectionError", message: "No modules are enabled." }));
  });

  it("rejects all modules null as no-modules", () => {
    expect(() =>
      resolveBlinkIdModules({ documentCaptureModule: null, barcodeModule: null, vizModule: null, mrzModule: null }),
    ).toThrow("No modules are enabled.");
  });

  it("rejects enhanced PDF417 with PDF417 scanning off, like core", () => {
    expect(() =>
      resolveBlinkIdModules({ barcodeModule: { pdf417ScanningEnabled: false, enhancedPdf417Enabled: true } }),
    ).toThrow(
      expect.objectContaining({
        name: "BlinkIdModuleSelectionError",
        message: "`barcodeModule.pdf417ScanningEnabled` must be `true` to use `barcodeModule.enhancedPdf417Enabled`",
      }),
    );
  });

  it("treats a null enhancedPdf417Enabled as unset", () => {
    const enhancedPdf417Enabled = null as unknown as boolean;
    expect(resolveBlinkIdModules({ barcodeModule: { enhancedPdf417Enabled } }).enhancedPdf417).toBe(true);
    expect(
      resolveBlinkIdModules({ barcodeModule: { pdf417ScanningEnabled: false, enhancedPdf417Enabled } }).enhancedPdf417,
    ).toBe(false);
  });

  it("rejects viz without document capture", () => {
    expect(() => resolveBlinkIdModules({ documentCaptureModule: null })).toThrow(
      expect.objectContaining({ name: "BlinkIdModuleSelectionError", message: "VIZ needs document capture." }),
    );
  });

  // Core enables MRZ unless `mrzModule` is `null`, and MRZ needs document capture.
  it.each([
    ["omitted", {}],
    ["enabled", { mrzModule: {} }],
  ])("rejects MRZ %s without document capture, like core", (_, mrz) => {
    expect(() => resolveBlinkIdModules({ documentCaptureModule: null, vizModule: null, ...mrz })).toThrow(
      expect.objectContaining({
        name: "BlinkIdModuleSelectionError",
        message: "`documentCaptureModule` must be enabled to use `mrzModule`",
      }),
    );
  });

  it("accepts barcode only when MRZ is off", () => {
    expect(resolveBlinkIdModules({ documentCaptureModule: null, vizModule: null, mrzModule: null })).toMatchObject({
      documentCapture: false,
      barcode: true,
      viz: false,
    });
  });
});

describe("planBlinkIdModelPack", () => {
  it("takes the pack and OTA databases of the selection's configuration", () => {
    expect(planBlinkIdModelPack({ barcodeModule: { enhancedPdf417Enabled: false }, mrzModule: null }, index)).toEqual({
      pack: index.packs[0],
      otaFilenames: ["k.zzip", "t.zzip"],
    });
    expect(planBlinkIdModelPack({ barcodeModule: null, vizModule: null }, index)).toEqual({
      pack: index.packs[1],
      otaFilenames: ["k.zzip"],
    });
  });

  it("plans no pack for a configuration without model files", () => {
    expect(
      planBlinkIdModelPack(
        {
          documentCaptureModule: null,
          vizModule: null,
          mrzModule: null,
          barcodeModule: { enhancedPdf417Enabled: false },
        },
        index,
      ),
    ).toEqual({ pack: undefined, otaFilenames: ["k.zzip"] });
  });

  it("rejects a selection without a configuration", () => {
    expect(() => planBlinkIdModelPack(undefined, index)).toThrow(
      expect.objectContaining({
        name: "BlinkIdModuleSelectionError",
        message: "No BlinkID model pack for the selected modules: documentCapture, barcode, enhancedPdf417, viz",
      }),
    );
  });

  it("rejects a configuration whose pack is missing from the index", () => {
    expect(() => planBlinkIdModelPack({ barcodeModule: null, vizModule: null }, { ...index, packs: [] })).toThrow(
      expect.objectContaining({
        name: "BlinkIdModuleSelectionError",
        message: "BlinkID model pack capture.data for the selected modules is missing: documentCapture",
      }),
    );
  });

  it("rejects selections core rejects before looking up the index", () => {
    expect(() => planBlinkIdModelPack({ documentCaptureModule: null }, index)).toThrow("VIZ needs document capture.");
  });

  it("rejects an unsupported schemaVersion", () => {
    expect(() => planBlinkIdModelPack(undefined, { ...index, schemaVersion: 3 })).toThrow(
      "Unsupported BlinkID model pack index schemaVersion 3",
    );
  });

  it("the built index has a configuration for every valid selection, with a pack holding hashed files", () => {
    for (const selection of enumerateBlinkIdModuleSelections()) {
      const modules = blinkIdModuleNames(selection).join();
      const configuration = modelPackIndex.configurations.find((candidate) => candidate.modules.join() === modules);
      const pack = modelPackIndex.packs.find(({ filename }) => filename === configuration?.pack);

      expect(configuration, modules).toBeDefined();
      expect(Boolean(configuration?.pack), modules).toBe(Boolean(pack));
      expect(pack?.files.map(({ filename }) => modelPackIndex.sha256[filename]) ?? []).not.toContain(undefined);
    }
  });
});
