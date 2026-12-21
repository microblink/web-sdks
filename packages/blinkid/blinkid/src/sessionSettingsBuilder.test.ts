/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { describe, expectTypeOf, it } from "vitest";

import { SessionSettingsBuilder } from "./sessionSettingsBuilder";

describe("SessionSettingsBuilder", () => {
  it("returns settings that need guards for the fields the SDK resolves and the modules a preset disables", () => {
    const builder = new SessionSettingsBuilder();
    const { documentCaptureModule } = builder.buildDocumentVideoSettings().scanningSettings;
    const { vizModule } = builder.buildStandaloneBarcodeSettings().scanningSettings;

    // @ts-expect-error inputImageMargin is undefined until the session resolves it
    expectTypeOf(() => documentCaptureModule?.inputImageMargin.toFixed(2)).toBeFunction();
    expectTypeOf(documentCaptureModule?.inputImageMargin?.toFixed(2)).toEqualTypeOf<string | undefined>();
    // @ts-expect-error the standalone barcode preset disables the VIZ module
    expectTypeOf(() => vizModule.presenceMandatory).toBeFunction();
    expectTypeOf(vizModule?.presenceMandatory).toEqualTypeOf<boolean | undefined>();
  });
});
