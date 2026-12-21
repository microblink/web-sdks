/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { BlinkIdWorkerInitSettings, BlinkIdWorkerProxy, ProgressStatusCallback } from "@microblink/blinkid-worker";
import { createProxyWorker } from "@microblink/core-common/createProxyWorker";
import { getUserId } from "@microblink/core-common/getUserId";
import { isLowMemoryDevice } from "@microblink/core-common/isLowMemoryDevice";
import { proxy, Remote } from "comlink";
import type { SetOptional, Simplify } from "type-fest";

/**
 * Configuration options for initializing the BlinkID core.
 *
 * This type extends the BlinkIdWorkerInitSettings type by making the userId property optional. It allows for partial
 * configuration of the initialization settings.
 */
export type BlinkIdInitSettings = SetOptional<
  BlinkIdWorkerInitSettings,
  // User ID is optional outside the worker scope
  "userId"
>;

/**
 * Represents the BlinkID core instance.
 *
 * This type extends the Remote type from Comlink, which is used to proxy calls to the BlinkID worker. It simplifies the
 * type to remove unnecessary complexity.
 */
export type BlinkIdCore = Simplify<Remote<BlinkIdWorkerProxy>>;

const STORAGE_KEY = "blinkid-userid";

/** Low-memory mobile devices turn enhanced PDF417 off when the scanning settings leave it unset. */
async function withLowMemoryDefault(scanningSettings: BlinkIdInitSettings["scanningSettings"]) {
  const barcodeModule = scanningSettings?.barcodeModule;
  if (barcodeModule === null || barcodeModule?.enhancedPdf417Enabled != null || (await isLowMemoryDevice()) !== true) {
    return scanningSettings;
  }
  return { ...scanningSettings, barcodeModule: { ...barcodeModule, enhancedPdf417Enabled: false } };
}

/**
 * Resolves a relative model location against the page. The worker can run from a `blob:` URL, against which a relative
 * URL can't be resolved. A blank location stays as it is, so the worker falls back to its default.
 */
function resolveModelResourcesLocation(modelResourcesLocation: string | undefined) {
  return modelResourcesLocation?.trim()
    ? new URL(modelResourcesLocation, window.location.href).href
    : modelResourcesLocation;
}

/**
 * Creates and initializes a BlinkID core instance.
 *
 * @param settings - Configuration for BlinkID initialization including license key and resources location
 * @param progressCallback - Optional callback for tracking resource downloads across Wasm, model, and OTA files. Use
 *   `progress` as the monotonic display value because byte totals can change or reset during resource retries. The
 *   terminal event is emitted only after all selected OTA files have been persisted to MEMFS.
 * @returns Promise that resolves with initialized BlinkID core instance
 * @throws Error if initialization fails
 */
export async function loadBlinkIdCore(
  settings: BlinkIdInitSettings,
  progressCallback?: ProgressStatusCallback,
): Promise<BlinkIdCore> {
  const resourcesLocation = settings.resourcesLocation ?? window.location.href;
  const initSettings: BlinkIdWorkerInitSettings = {
    ...settings,
    resourcesLocation,
    userId: settings.userId ?? getUserId(STORAGE_KEY),
    scanningSettings: await withLowMemoryDefault(settings.scanningSettings),
    modelResourcesLocation: resolveModelResourcesLocation(settings.modelResourcesLocation),
  };
  const proxyProgressCallback = progressCallback ? proxy(progressCallback) : undefined;

  const remoteWorker = await createProxyWorker<BlinkIdWorkerProxy>(resourcesLocation, "blinkid-worker.js");

  try {
    await remoteWorker.initBlinkId(initSettings, proxyProgressCallback);

    return remoteWorker;
  } catch (error) {
    void remoteWorker.terminate();

    throw new Error("Failed to initialize BlinkID", {
      cause: error,
    });
  }
}
