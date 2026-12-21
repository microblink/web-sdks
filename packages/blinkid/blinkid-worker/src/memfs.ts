/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { MemFSModule } from "@microblink/blinkid-wasm";

export function createDirectory(module: MemFSModule, directory: string) {
  const segments = directory.split("/").filter(Boolean);
  let parent = "/";

  for (const segment of segments) {
    try {
      module.FS_createPath(parent, segment, true, true);
    } catch {
      // Emscripten throws if the path already exists, so existing path segments
      // are expected.
    }
    parent = parent === "/" ? `/${segment}` : `${parent}/${segment}`;
  }
}

export function writeFile(module: MemFSModule, directory: string, filename: string, data: Uint8Array) {
  try {
    module.FS_unlink(`${directory}/${filename}`);
  } catch {
    // Ignore missing files; unlink is only used to make repeated init attempts
    // deterministic when the same worker survives a failed initialization.
  }

  // With canOwn, MEMFS takes the data without a copy.
  module.FS_createDataFile(directory, filename, data, true, true, true);
}
