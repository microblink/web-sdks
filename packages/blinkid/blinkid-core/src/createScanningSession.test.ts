/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { describe, expectTypeOf, it } from "vitest";

import type { BlinkIdCore, BlinkIdSessionSettingsInput } from "./index";
import { buildDocumentVideoSettings } from "./index";

describe("createScanningSession", () => {
  it("rejects scanningSettings, which go to loadBlinkIdCore", () => {
    type CreateScanningSession = BlinkIdCore["createScanningSession"];
    const preset = buildDocumentVideoSettings();
    const sessionSettings: BlinkIdSessionSettingsInput = {};
    const { scanningSettings, ...rest } = preset;

    // @ts-expect-error a preset carries scanningSettings
    expectTypeOf<CreateScanningSession>().toBeCallableWith(preset);
    // @ts-expect-error BlinkIdSessionSettingsInput may carry scanningSettings
    expectTypeOf<CreateScanningSession>().toBeCallableWith(sessionSettings);

    expectTypeOf<CreateScanningSession>().toBeCallableWith({ scanningMode: "single" });
    expectTypeOf<CreateScanningSession>().toBeCallableWith(rest);
    expectTypeOf<CreateScanningSession>().toBeCallableWith(undefined);
  });
});
