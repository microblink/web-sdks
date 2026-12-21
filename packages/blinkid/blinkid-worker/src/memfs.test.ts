/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { describe, expect, it, vi } from "vitest";

import { writeFile } from "./memfs";

const data = new Uint8Array([1, 2, 3]);

const createModule = () => ({
  FS_createPath: vi.fn(),
  FS_createDataFile: vi.fn(),
  FS_readFile: vi.fn(),
  FS_unlink: vi.fn(),
});

describe("writeFile", () => {
  it("unlinks the old file, then hands the data to MEMFS without a copy", () => {
    const module = createModule();

    writeFile(module, "/dir", "file.bin", data);

    expect(module.FS_unlink).toHaveBeenCalledWith("/dir/file.bin");
    expect(module.FS_createDataFile).toHaveBeenCalledWith("/dir", "file.bin", data, true, true, true);
    expect(module.FS_unlink.mock.invocationCallOrder[0]).toBeLessThan(
      module.FS_createDataFile.mock.invocationCallOrder[0]!,
    );
  });

  it("ignores a missing old file", () => {
    const module = createModule();
    module.FS_unlink.mockImplementation(() => {
      throw new Error("ENOENT");
    });

    writeFile(module, "/dir", "file.bin", data);

    expect(module.FS_createDataFile).toHaveBeenCalledWith("/dir", "file.bin", data, true, true, true);
  });
});
