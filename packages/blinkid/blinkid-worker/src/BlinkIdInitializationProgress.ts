/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { DownloadProgress } from "@microblink/worker-common/downloadResourceBuffer";

import type { BlinkIdOtaResource } from "./otaResources";

// Limit non-terminal progress callbacks to approximately 30 frames per second.
const DOWNLOAD_PROGRESS_UPDATE_INTERVAL = 32;

type ResourceProgress = {
  loaded: number;
  contentLength: number;
};

/** Receives aggregate initialization download progress. */
export type ProgressStatusCallback = (progress: DownloadProgress) => void;

/**
 * Aggregates Wasm, model, and OTA downloads into monotonic initialization progress.
 *
 * The pack and manifest sizes provide the initial model and OTA totals; OTA resources join once the hosted OTA manifest
 * is resolved. Response `Content-Length` values replace those estimates when downloads begin. Completion reaches `100`
 * only after the caller confirms all OTA resources were persisted to MEMFS.
 */
export class BlinkIdInitializationProgress {
  readonly #callback: ProgressStatusCallback;
  readonly #modelProgress: ResourceProgress | undefined;
  readonly #otaProgress = new Map<string, ResourceProgress>();

  #lastProgress = 0;
  #lastProgressUpdate = 0;
  #wasmLoaded = 0;
  #wasmContentLength = 0;

  constructor(callback: ProgressStatusCallback, modelPack: { size: number } | undefined) {
    this.#callback = callback;
    this.#modelProgress = modelPack && { loaded: 0, contentLength: modelPack.size };
  }

  updateWasm(wasmProgress: DownloadProgress, force = false) {
    this.#wasmLoaded = wasmProgress.loaded;
    this.#wasmContentLength = wasmProgress.contentLength;

    this.#emit(this.#calculateProgress(), false, force);
  }

  setSelectedOtaResources(resources: BlinkIdOtaResource[]) {
    this.#setOtaResources(resources);
    this.#emit(this.#calculateProgress(), false, true);
  }

  updateOta(filename: string, progress: DownloadProgress) {
    this.#updateResource(this.#otaProgress.get(filename), progress);
  }

  updateModel(progress: DownloadProgress) {
    this.#updateResource(this.#modelProgress, progress);
  }

  complete() {
    this.#emit(100, true, true);
  }

  #updateResource(current: ResourceProgress | undefined, progress: DownloadProgress) {
    if (!current) {
      return;
    }

    const isResponseStart = !progress.finished && progress.loaded === 0;
    if (isResponseStart || progress.finished) {
      current.loaded = progress.loaded;
    } else {
      current.loaded = Math.max(current.loaded, progress.loaded);
    }
    if (progress.contentLength > 0) {
      current.contentLength =
        progress.finished || isResponseStart
          ? progress.contentLength
          : Math.max(current.contentLength, progress.contentLength);
    }

    this.#emit(this.#calculateProgress(), false);
  }

  #setOtaResources(resources: BlinkIdOtaResource[]) {
    this.#otaProgress.clear();
    for (const resource of resources) {
      const contentLength = resource.contentLength;
      if (contentLength === undefined || !Number.isSafeInteger(contentLength) || contentLength <= 0) {
        throw new Error(`BlinkID OTA resource ${resource.filename} is missing a valid contentLength`);
      }

      this.#otaProgress.set(resource.filename, {
        loaded: 0,
        contentLength,
      });
    }
  }

  #resources(): ResourceProgress[] {
    return [...(this.#modelProgress ? [this.#modelProgress] : []), ...this.#otaProgress.values()];
  }

  #calculateProgress(): number {
    const resources = this.#resources();
    const totalContentLength = this.#wasmContentLength + resources.reduce((total, r) => total + r.contentLength, 0);
    if (totalContentLength === 0) {
      return 0;
    }

    const resourcesLoaded = resources.reduce((total, r) => total + Math.min(r.loaded, r.contentLength), 0);
    return Math.min(Math.round(((this.#wasmLoaded + resourcesLoaded) / totalContentLength) * 100), 100);
  }

  #emit(progress: number, finished: boolean, force = false) {
    const currentTime = performance.now();
    if (!force && currentTime - this.#lastProgressUpdate < DOWNLOAD_PROGRESS_UPDATE_INTERVAL) {
      return;
    }

    this.#lastProgressUpdate = currentTime;
    this.#lastProgress = finished ? 100 : Math.max(this.#lastProgress, Math.min(progress, 99));

    const resources = this.#resources();
    this.#callback({
      loaded: this.#wasmLoaded + resources.reduce((total, r) => total + r.loaded, 0),
      contentLength: this.#wasmContentLength + resources.reduce((total, r) => total + r.contentLength, 0),
      progress: this.#lastProgress,
      finished,
    });
  }
}
