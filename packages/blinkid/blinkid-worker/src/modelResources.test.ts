/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { BlinkIdModelPack } from "@microblink/blinkid-wasm/model-packs.json";
import { ResourceDownloadError, type DownloadProgress } from "@microblink/worker-common/downloadResourceBuffer";
import { describe, expect, it, vi } from "vitest";

import { downloadBlinkIdModelPackLazy, resolveBlinkIdModelResourcesLocation } from "./modelResources";

const MODELS_URL = "https://app.test/resources/models";
const PACK_FILENAME = "test.0123456789ab.data";
const PACK_URL = `${MODELS_URL}/${PACK_FILENAME}`;

const encode = (text: string) => new Uint8Array(new TextEncoder().encode(text));

const sha256Hex = async (bytes: Uint8Array<ArrayBuffer>) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

const createModelFile = async (filename: string, content: string) => {
  const bytes = encode(content);
  const file = { filename, sha256: await sha256Hex(bytes), size: bytes.byteLength };
  return { file, bytes };
};

/** A pack of the given files concatenated in order, as the build writes it. */
const createPack = async (contents: Record<string, string>) => {
  const models = await Promise.all(
    Object.entries(contents).map(([filename, content]) => createModelFile(filename, content)),
  );
  const bytes = new Uint8Array(models.reduce((total, { file }) => total + file.size, 0));
  let offset = 0;
  const packFiles = models.map(({ file, bytes: fileBytes }) => {
    bytes.set(fileBytes, offset);
    offset += file.size;
    return { filename: file.filename, offset: offset - file.size, size: file.size };
  });
  const pack: BlinkIdModelPack = { filename: PACK_FILENAME, size: bytes.byteLength, files: packFiles };
  return { pack, fileHashes: Object.fromEntries(models.map(({ file }) => [file.filename, file.sha256])), bytes };
};

type Route = () => Response | Promise<Response>;

const createFetch = (routes: Record<string, Route>) =>
  vi.fn<typeof fetch>(async (input) => {
    const route = routes[String(input)];
    return route ? route() : new Response(null, { status: 404, statusText: "Not Found" });
  });

const createModule = () => {
  const files = new Map<string, Uint8Array>();

  return {
    files,
    module: {
      FS_createPath: vi.fn(),
      FS_createDataFile: vi.fn(
        (parent: string, name: string, data: Uint8Array, _canRead: boolean, _canWrite: boolean, _canOwn?: boolean) => {
          const path = `${parent}/${name}`;
          if (files.has(path)) {
            throw new Error("File exists");
          }
          files.set(path, data);
        },
      ),
      FS_readFile: vi.fn(),
      FS_unlink: vi.fn((path: string) => {
        if (!files.delete(path)) {
          throw new Error(`No such file: ${path}`);
        }
      }),
    },
  };
};

const requestedUrls = (fetchFn: ReturnType<typeof createFetch>) => fetchFn.mock.calls.map(([input]) => String(input));

const downloadError = (download: Promise<unknown>) =>
  download.then(
    () => {
      throw new Error("expected the download to fail");
    },
    (error: unknown) => error as Error,
  );

describe("resolveBlinkIdModelResourcesLocation", () => {
  it("defaults to resources/models under the resources path, with or without its trailing slash", () => {
    expect(resolveBlinkIdModelResourcesLocation(undefined, "https://app.test/resources/")).toBe(MODELS_URL);
    expect(resolveBlinkIdModelResourcesLocation(undefined, "https://app.test/resources")).toBe(MODELS_URL);
  });

  it("uses a configured location, trimmed and without a trailing slash", () => {
    expect(resolveBlinkIdModelResourcesLocation(" https://models.test/v1/ ", "https://app.test/resources/")).toBe(
      "https://models.test/v1",
    );
    expect(resolveBlinkIdModelResourcesLocation("https://models.test/v1", "https://app.test/resources/")).toBe(
      "https://models.test/v1",
    );
  });

  it("keeps the site root", () => {
    expect(resolveBlinkIdModelResourcesLocation("/", "https://app.test/resources/")).toBe("");
  });

  it("treats a blank location as the default", () => {
    expect(resolveBlinkIdModelResourcesLocation("  ", "https://app.test/resources/")).toBe(MODELS_URL);
  });
});

describe("downloadBlinkIdModelPackLazy", () => {
  it("requests the pack once from modelResourcesLocation", async () => {
    const { pack, fileHashes, bytes } = await createPack({ "A.bin": "alpha", "B.bin": "bravo-model" });
    const fetchFn = createFetch({ [PACK_URL]: () => new Response(bytes) });

    await downloadBlinkIdModelPackLazy({
      pack,
      fileHashes,
      modelResourcesLocation: resolveBlinkIdModelResourcesLocation(
        undefined,
        new URL("resources/", "https://app.test/").toString(),
      ),
      fetchFn,
    });

    expect(requestedUrls(fetchFn)).toEqual([PACK_URL]);
  });

  it("requests the pack from the site root when the location is /", async () => {
    const { pack, fileHashes, bytes } = await createPack({ "A.bin": "alpha" });
    const fetchFn = createFetch({ [`/${PACK_FILENAME}`]: () => new Response(bytes) });

    await downloadBlinkIdModelPackLazy({
      pack,
      fileHashes,
      modelResourcesLocation: resolveBlinkIdModelResourcesLocation("/", "https://app.test/resources/"),
      fetchFn,
    });

    expect(requestedUrls(fetchFn)).toEqual([`/${PACK_FILENAME}`]);
  });

  it("writes every file slice to MEMFS", async () => {
    const { pack, fileHashes, bytes } = await createPack({ "A.bin": "alpha", "B.bin": "bravo-model" });
    const fetchFn = createFetch({ [PACK_URL]: () => new Response(bytes) });
    const { module } = createModule();

    const write = await downloadBlinkIdModelPackLazy({ pack, fileHashes, modelResourcesLocation: MODELS_URL, fetchFn });

    write(module);
    expect(module.FS_createDataFile).toHaveBeenCalledTimes(2);
    expect(module.FS_createDataFile).toHaveBeenCalledWith(
      "/microblink/blinkid",
      "A.bin",
      encode("alpha"),
      true,
      true,
      true,
    );
    expect(module.FS_createDataFile).toHaveBeenCalledWith(
      "/microblink/blinkid",
      "B.bin",
      encode("bravo-model"),
      true,
      true,
      true,
    );
  });

  it("rejects a pack whose file slice does not match", async () => {
    const { pack, fileHashes } = await createPack({ "A.bin": "alpha", "B.bin": "bravo" });
    const fetchFn = createFetch({ [PACK_URL]: () => new Response(encode("alphabravO")) });

    const error = await downloadError(
      downloadBlinkIdModelPackLazy({ pack, fileHashes, modelResourcesLocation: MODELS_URL, fetchFn }),
    );

    expect(error).toBeInstanceOf(ResourceDownloadError);
    expect(error.message).toBe(
      `Failed to download BlinkID model pack ${PACK_FILENAME} from ${PACK_URL} (B.bin does not match its SHA-256 hash)`,
    );
    expect(error.cause).not.toBeInstanceOf(ResourceDownloadError);
  });

  it("loads the pack unverified, with a warning, outside a secure context", async () => {
    const { pack, fileHashes } = await createPack({ "A.bin": "alpha", "B.bin": "bravo" });
    const fetchFn = createFetch({ [PACK_URL]: () => new Response(encode("alphabravO")) });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubGlobal("crypto", {});
    const { module } = createModule();

    try {
      const write = await downloadBlinkIdModelPackLazy({
        pack,
        fileHashes,
        modelResourcesLocation: MODELS_URL,
        fetchFn,
      });
      write(module);

      expect(warn).toHaveBeenCalledExactlyOnceWith(
        "BlinkID can't verify its model files outside a secure context (HTTPS or localhost).",
      );
      expect(module.FS_createDataFile).toHaveBeenCalledWith(
        "/microblink/blinkid",
        "B.bin",
        encode("bravO"),
        true,
        true,
        true,
      );
    } finally {
      vi.unstubAllGlobals();
      warn.mockRestore();
    }
  });

  it("still checks the size outside a secure context", async () => {
    const { pack, fileHashes, bytes } = await createPack({ "A.bin": "alpha" });
    const fetchFn = createFetch({ [PACK_URL]: () => new Response(bytes.subarray(0, -1)) });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubGlobal("crypto", {});

    try {
      const error = await downloadError(
        downloadBlinkIdModelPackLazy({ pack, fileHashes, modelResourcesLocation: MODELS_URL, fetchFn }),
      );
      expect(error.message).toContain("instead of the expected 5");
    } finally {
      vi.unstubAllGlobals();
      warn.mockRestore();
    }
  });

  it("rejects a truncated pack", async () => {
    const { pack, fileHashes, bytes } = await createPack({ "A.bin": "alpha", "B.bin": "bravo" });
    const fetchFn = createFetch({ [PACK_URL]: () => new Response(bytes.subarray(0, -1)) });

    const error = await downloadError(
      downloadBlinkIdModelPackLazy({ pack, fileHashes, modelResourcesLocation: MODELS_URL, fetchFn }),
    );

    expect(error).toBeInstanceOf(ResourceDownloadError);
    expect(error.message).toContain(`Failed to download BlinkID model pack ${PACK_FILENAME} from ${PACK_URL} (`);
    expect(error.message).toContain("instead of the expected 10");
  });

  it("rejects a pack larger than expected and cancels the read", async () => {
    const { pack, fileHashes, bytes } = await createPack({ "A.bin": "alpha", "B.bin": "bravo" });
    const cancel = vi.fn();
    const body = new ReadableStream({
      start: (controller) => controller.enqueue(new Uint8Array([...bytes, 0])),
      cancel,
    });
    const fetchFn = createFetch({ [PACK_URL]: () => new Response(body) });

    const error = await downloadError(
      downloadBlinkIdModelPackLazy({ pack, fileHashes, modelResourcesLocation: MODELS_URL, fetchFn }),
    );

    expect(error).toBeInstanceOf(ResourceDownloadError);
    expect(error.message).toBe(
      `Failed to download BlinkID model pack ${PACK_FILENAME} from ${PACK_URL} (Response is larger than the expected 10 bytes)`,
    );
    expect(cancel).toHaveBeenCalledOnce();
  });

  it("rejects a response without a body", async () => {
    const { pack, fileHashes } = await createPack({ "A.bin": "alpha" });
    const fetchFn = createFetch({ [PACK_URL]: () => new Response(null) });

    const error = await downloadError(
      downloadBlinkIdModelPackLazy({ pack, fileHashes, modelResourcesLocation: MODELS_URL, fetchFn }),
    );

    expect(error).toBeInstanceOf(ResourceDownloadError);
    expect(error.message).toBe(
      `Failed to download BlinkID model pack ${PACK_FILENAME} from ${PACK_URL} (Response has no body)`,
    );
  });

  it("rejects a missing pack without writing anything to MEMFS", async () => {
    const { pack, fileHashes } = await createPack({ "A.bin": "alpha", "B.bin": "bravo" });
    const fetchFn = createFetch({
      [PACK_URL]: () => new Response(null, { status: 404, statusText: "Not Found" }),
    });
    const { module } = createModule();

    const error = await downloadError(
      downloadBlinkIdModelPackLazy({ pack, fileHashes, modelResourcesLocation: MODELS_URL, fetchFn }),
    );

    expect(error).toBeInstanceOf(ResourceDownloadError);
    expect(error.message).toBe(
      `Failed to download BlinkID model pack ${PACK_FILENAME} from ${PACK_URL} (HTTP 404 Not Found)`,
    );
    expect(error.cause).not.toBeInstanceOf(ResourceDownloadError);
    expect(module.FS_createPath).not.toHaveBeenCalled();
    expect(module.FS_createDataFile).not.toHaveBeenCalled();
  });

  it("makes no request when no model files are needed", async () => {
    const fetchFn = createFetch({});
    const { module } = createModule();

    const write = await downloadBlinkIdModelPackLazy({
      pack: undefined,
      fileHashes: {},
      modelResourcesLocation: MODELS_URL,
      fetchFn,
    });

    write(module);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(module.FS_createPath).toHaveBeenCalled();
    expect(module.FS_createDataFile).not.toHaveBeenCalled();
  });

  it("reports progress against the pack size", async () => {
    const { pack, fileHashes, bytes } = await createPack({ "A.bin": "alpha", "B.bin": "bravo" });
    const fetchFn = createFetch({ [PACK_URL]: () => new Response(bytes) });
    const progressEvents: DownloadProgress[] = [];

    await downloadBlinkIdModelPackLazy({
      pack,
      fileHashes,
      modelResourcesLocation: MODELS_URL,
      fetchFn,
      progressCallback: (progress) => progressEvents.push(progress),
    });

    expect(progressEvents.every((progress) => progress.contentLength === pack.size)).toBe(true);
    expect(progressEvents.at(-1)).toEqual({
      loaded: pack.size,
      contentLength: pack.size,
      progress: 100,
      finished: true,
    });
  });

  it("times out a pack whose body stalls partway", async () => {
    vi.useFakeTimers();
    const { pack, fileHashes, bytes } = await createPack({ "A.bin": "alpha", "B.bin": "bravo" });
    const fetchFn = vi.fn<typeof fetch>((_input, init) => {
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(bytes.subarray(0, 4));
          // Like a real fetch, aborting the request errors its body.
          init?.signal?.addEventListener("abort", () => controller.error(init.signal!.reason), { once: true });
        },
      });
      return Promise.resolve(new Response(body));
    });

    try {
      const error = downloadError(
        downloadBlinkIdModelPackLazy({ pack, fileHashes, modelResourcesLocation: MODELS_URL, fetchFn, timeoutMs: 5 }),
      );

      await vi.advanceTimersByTimeAsync(5);

      // Without the timeout the download would still be pending here.
      const settled = await Promise.race([error, Promise.resolve(undefined)]);
      expect(settled).toBeInstanceOf(ResourceDownloadError);
      expect(settled?.message).toBe(
        `Failed to download BlinkID model pack ${PACK_FILENAME} from ${PACK_URL} ` +
          `(Timed out downloading BlinkID model pack ${PACK_FILENAME} after 5 ms without receiving data)`,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("applies the inactivity timeout to the request", async () => {
    vi.useFakeTimers();
    const { pack, fileHashes } = await createPack({ "A.bin": "alpha" });
    const fetchFn = vi.fn<typeof fetch>(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("request aborted")), { once: true });
        }),
    );

    try {
      const error = downloadError(
        downloadBlinkIdModelPackLazy({ pack, fileHashes, modelResourcesLocation: MODELS_URL, fetchFn, timeoutMs: 5 }),
      );

      await vi.advanceTimersByTimeAsync(5);

      expect((await error).message).toContain(PACK_URL);
    } finally {
      vi.useRealTimers();
    }
  });
});
