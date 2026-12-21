/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { describe, expect, expectTypeOf, it } from "vitest";

import {
  buildDocumentPhotoSettings,
  buildDocumentVideoSettings,
  buildStandaloneBarcodeSettings,
  buildVerifyCaptureSettings,
  loadBlinkIdCore,
  type PresetSessionSettings,
} from "./index";

describe("session settings presets", () => {
  it("are exported from the package and return session settings", () => {
    expect(buildDocumentPhotoSettings()).toMatchObject({ inputImageSource: "photo" });
    expect(buildDocumentVideoSettings({ quality: "high-accuracy" })).toMatchObject({ inputImageSource: "video" });
    expect(buildStandaloneBarcodeSettings()).toMatchObject({
      scanningMode: "single",
      scanningSettings: { documentCaptureModule: null, barcodeModule: { presenceMandatory: true } },
    });
    expect(buildVerifyCaptureSettings()).toMatchObject({
      scanningSettings: { documentCaptureModule: { faceImageExtractionEnabled: true } },
    });
  });

  it("return scanning settings that loadBlinkIdCore accepts", () => {
    const { scanningSettings } = buildStandaloneBarcodeSettings();

    expectTypeOf(buildStandaloneBarcodeSettings()).toEqualTypeOf<PresetSessionSettings>();
    expectTypeOf(scanningSettings.documentCaptureModule).toBeNullable();
    expectTypeOf(loadBlinkIdCore).toBeCallableWith({ licenseKey: "", scanningSettings });
  });

  it("need guards for the fields the SDK resolves and the modules a preset disables", () => {
    const { documentCaptureModule } = buildDocumentVideoSettings().scanningSettings;
    const { vizModule } = buildStandaloneBarcodeSettings().scanningSettings;

    // @ts-expect-error inputImageMargin is undefined until the session resolves it
    expectTypeOf(() => documentCaptureModule?.inputImageMargin.toFixed(2)).toBeFunction();
    expectTypeOf(documentCaptureModule?.inputImageMargin?.toFixed(2)).toEqualTypeOf<string | undefined>();
    // @ts-expect-error the standalone barcode preset disables the VIZ module
    expectTypeOf(() => vizModule.presenceMandatory).toBeFunction();
    expectTypeOf(vizModule?.presenceMandatory).toEqualTypeOf<boolean | undefined>();
  });
});
