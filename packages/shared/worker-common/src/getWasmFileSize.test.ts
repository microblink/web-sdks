/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { describe, expect, it } from "vitest";

import { getWasmFileSize, type SizeManifest } from "./getWasmFileSize";

const manifest: SizeManifest = {
  wasm: {
    simd: 1200,
    "simd-threads": 1300,
    "simd-relaxed": 1250,
    "simd-relaxed-threads": 1350,
  },
  data: {
    simd: 2100,
    "simd-threads": 2200,
    "simd-relaxed": 2150,
    "simd-relaxed-threads": 2250,
  },
};

describe("getWasmFileSize", () => {
  it("returns correct size for known wasm file", () => {
    const size = getWasmFileSize({ fileType: "wasm", variant: "simd" }, manifest);
    expect(typeof size).toBe("number");
    expect(size).toBe(1200);
  });

  it("returns correct size for known data file", () => {
    const size = getWasmFileSize({ fileType: "data", variant: "simd" }, manifest);
    expect(typeof size).toBe("number");
    expect(size).toBe(2100);
  });

  it("throws for unknown file type or variant", () => {
    expect(() => {
      getWasmFileSize(
        // @ts-expect-error Testing invalid parameters
        { fileType: "invalid", variant: "simd" },
        manifest,
      );
    }).toThrow();
  });
});
