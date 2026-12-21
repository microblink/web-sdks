/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { MemFSModule } from "@microblink/blinkid-wasm";
import type { BlinkIdModelPack } from "@microblink/blinkid-wasm/model-packs.json";
import { buildResourcePath } from "@microblink/worker-common/buildResourcePath";
import {
  fetchWithInactivityTimeout,
  ResourceDownloadError,
  type DownloadProgress,
} from "@microblink/worker-common/downloadResourceBuffer";

import { createDirectory, writeFile } from "./memfs";
import { trimResourceUrl } from "./utils";

export const BLINK_ID_MODELS_PATH = "/microblink/blinkid";
export const BLINK_ID_MODELS_DIRECTORY = "models";

export type DownloadBlinkIdModelPackParams = {
  pack: BlinkIdModelPack | undefined;
  /** SHA-256 of each model file, by filename. */
  fileHashes: Readonly<Record<string, string>>;
  modelResourcesLocation: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
  progressCallback?: (progress: DownloadProgress) => void;
};

/**
 * Resolves where model files are requested from, without a trailing slash, defaulting to the SDK's own
 * `resources/models` directory. Only a blank location falls back: `"/"` is the site root and resolves to `""`.
 */
export function resolveBlinkIdModelResourcesLocation(
  modelResourcesLocation: string | undefined,
  resourcesPath: string,
): string {
  return modelResourcesLocation?.trim()
    ? trimResourceUrl(modelResourcesLocation)
    : buildResourcePath(resourcesPath, BLINK_ID_MODELS_DIRECTORY);
}

/**
 * Downloads `${modelResourcesLocation}/${pack.filename}` and verifies each model file in it against its SHA-256 hash.
 * Resolves with a writer only when every file matched; rejects otherwise. Without a pack, nothing is requested.
 */
export async function downloadBlinkIdModelPackLazy({
  pack,
  fileHashes,
  modelResourcesLocation,
  timeoutMs,
  fetchFn = fetch,
  progressCallback,
}: DownloadBlinkIdModelPackParams): Promise<(module: MemFSModule) => void> {
  const downloads = pack
    ? await downloadModelPack(
        pack,
        fileHashes,
        `${modelResourcesLocation}/${pack.filename}`,
        fetchFn,
        timeoutMs,
        progressCallback,
      )
    : [];

  return (module) => {
    createDirectory(module, BLINK_ID_MODELS_PATH);

    for (const { filename, data } of downloads) {
      writeFile(module, BLINK_ID_MODELS_PATH, filename, data);
    }
  };
}

/**
 * Returns each model file as a view into the pack buffer, so no file is copied. Errors inside are wrapped once in a
 * `ResourceDownloadError` naming the pack and its URL.
 */
async function downloadModelPack(
  pack: BlinkIdModelPack,
  fileHashes: Readonly<Record<string, string>>,
  url: string,
  fetchFn: typeof fetch,
  timeoutMs: number | undefined,
  reportProgress: ((progress: DownloadProgress) => void) | undefined,
): Promise<{ filename: string; data: Uint8Array<ArrayBuffer> }[]> {
  try {
    const response = await fetchWithInactivityTimeout({
      url,
      resourceDescription: `BlinkID model pack ${pack.filename}`,
      timeoutMs,
      fetchFn,
    });

    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
    }

    const data = await readModelResponse(response, pack.size, reportProgress);
    const downloads = [];

    // Web Crypto exists only in a secure context. Plain HTTP still works, as it did before, with only the size checked.
    const verifiable = Boolean(globalThis.crypto?.subtle);
    if (!verifiable) {
      console.warn("BlinkID can't verify its model files outside a secure context (HTTPS or localhost).");
    }

    for (const { filename, offset, size } of pack.files) {
      const fileData = data.subarray(offset, offset + size);
      if (verifiable && (await sha256Hex(fileData)) !== fileHashes[filename]) {
        throw new Error(`${filename} does not match its SHA-256 hash`);
      }
      downloads.push({ filename, data: fileData });
    }

    reportProgress?.({ loaded: data.byteLength, contentLength: data.byteLength, progress: 100, finished: true });
    return downloads;
  } catch (error) {
    throw new ResourceDownloadError(
      `Failed to download BlinkID model pack ${pack.filename} from ${url} (${error instanceof Error ? error.message : String(error)})`,
      error,
    );
  }
}

/** Reads the body into one buffer of the expected size, so no chunk list is held and concatenated. */
async function readModelResponse(
  response: Response,
  expectedSize: number,
  reportProgress: ((progress: DownloadProgress) => void) | undefined,
): Promise<Uint8Array<ArrayBuffer>> {
  const report = (loaded: number) =>
    reportProgress?.({
      loaded,
      contentLength: expectedSize,
      progress: Math.min(Math.round((loaded / expectedSize) * 100), 100),
      finished: false,
    });

  report(0);

  if (!response.body) {
    throw new Error("Response has no body");
  }

  const data = new Uint8Array(expectedSize);
  const reader = response.body.getReader();
  let loaded = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      if (loaded !== expectedSize) {
        throw new Error(`Response has ${loaded} bytes instead of the expected ${expectedSize}`);
      }
      return data;
    }

    if (loaded + value.byteLength > expectedSize) {
      await reader.cancel();
      throw new Error(`Response is larger than the expected ${expectedSize} bytes`);
    }

    data.set(value, loaded);
    loaded += value.byteLength;
    report(loaded);
  }
}

async function sha256Hex(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
