/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { ResourceFileType, WasmVariant } from "@microblink/wasm-common";

/** Parameters for looking up expected WASM/data file size. */
export type GetWasmFileSizeParams = {
  fileType: ResourceFileType;
  variant: WasmVariant;
};

/** Size in bytes of each Wasm variant's files. */
export type SizeManifest = Record<ResourceFileType, Record<WasmVariant, number>>;

export function getWasmFileSize(params: GetWasmFileSizeParams, manifest: SizeManifest): number {
  return manifest[params.fileType][params.variant];
}
