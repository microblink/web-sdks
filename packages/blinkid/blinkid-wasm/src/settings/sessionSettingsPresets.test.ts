/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { describe, expect, test } from "vitest";

import type { DocumentPhotoUseCase, DocumentVideoUseCase } from "./ScanningUseCase";
import {
  buildDocumentPhotoSettings,
  buildDocumentVideoSettings,
  buildStandaloneBarcodeSettings,
  buildVerifyCaptureSettings,
} from "./sessionSettingsPresets";
import fixture from "./sessionSettingsPresets.fixture.json";

// The fixture is the output of the Wasm preset bindings (Core Identity 389426fa64) before they were removed, for
// every use case combination, with `signatureImageExtractionEnabled` moved to the document capture module and
// `signatureImagePresenceMandatory` added as in Core Identity 28.0.0, whose presets are otherwise
// unchanged. JSON drops undefined, so unset optional fields and the undefined use case have no key,
// and toEqual treats them like the TypeScript output's missing keys. A field set where core leaves it unset fails too.
describe("session settings presets match Core Identity", () => {
  test.each(fixture.video)("buildDocumentVideoSettings($useCase)", ({ useCase, settings }) => {
    expect(buildDocumentVideoSettings(useCase as DocumentVideoUseCase | undefined)).toEqual(settings);
  });

  test.each(fixture.photo)("buildDocumentPhotoSettings($useCase)", ({ useCase, settings }) => {
    expect(buildDocumentPhotoSettings(useCase as DocumentPhotoUseCase | undefined)).toEqual(settings);
  });

  test("buildStandaloneBarcodeSettings", () => {
    expect(buildStandaloneBarcodeSettings()).toEqual(fixture.standaloneBarcode);
  });

  test("buildVerifyCaptureSettings", () => {
    expect(buildVerifyCaptureSettings()).toEqual(fixture.verifyCapture);
  });
});
