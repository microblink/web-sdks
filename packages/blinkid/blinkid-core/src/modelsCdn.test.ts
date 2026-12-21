/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { describe, expect, it } from "vitest";

import { version } from "../package.json" with { type: "json" };
import { BLINKID_MODELS_CDN_URL } from "./modelsCdn";

describe("BLINKID_MODELS_CDN_URL", () => {
  it("points at the models of this package version", () => {
    expect(BLINKID_MODELS_CDN_URL).toBe(`https://models.cdn.microblink.com/web/blinkid/v${version}/resources/models`);
  });
});
