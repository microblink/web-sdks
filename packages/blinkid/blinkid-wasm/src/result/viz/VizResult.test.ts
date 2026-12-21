/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { describe, expectTypeOf, test } from "vitest";

import type { BlinkIdScanningResult } from "../../session/BlinkIdScanningResult";
import type { StringResult } from "../StringResult";
import type { VizResult } from "./VizResult";

describe("VizResult", () => {
  // The binding returns `undefined` for an absent `signatureRemarks`, like the scanning result's field.
  test("types an absent signatureRemarks as undefined", () => {
    expectTypeOf<VizResult["signatureRemarks"]>().toEqualTypeOf<StringResult | undefined>();
    expectTypeOf<VizResult["signatureRemarks"]>().toEqualTypeOf<BlinkIdScanningResult["signatureRemarks"]>();
  });
});
