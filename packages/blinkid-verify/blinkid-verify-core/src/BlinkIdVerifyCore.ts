/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import {
  createCaptureLifecycle,
  type CameraCaptureHooks,
  type CaptureLifecycle,
} from "@microblink/blinkid-verify-wasm/browser";
import type {
  BlinkIdVerifyWorkerInitSettings,
  BlinkIdVerifyWorkerProxy,
  ProgressStatusCallback,
} from "@microblink/blinkid-verify-worker";
import { createProxyWorker } from "@microblink/core-common/createProxyWorker";
import { getUserId } from "@microblink/core-common/getUserId";
import { proxy, type Remote } from "comlink";
import type { Simplify } from "type-fest";

import { attachCameraSource, type RemoteScanningSession } from "./cameraSourceSession";

/**
 * Configuration options for initializing the BlinkIdVerify core.
 *
 * Ping `userId` is generated and persisted by the SDK. It is not part of the public initialization settings.
 */
export type BlinkIdVerifyInitSettings = Simplify<
  Omit<BlinkIdVerifyWorkerInitSettings, "userId" | "verifyApi" | "verifyApiBaseUrl"> & {
    /**
     * Base URL for Verify API requests.
     *
     * Omitted means `window.location.origin`. Relative values resolve against the page URL. The SDK always POSTs to
     * `{resolved}/api/v3/verify`. The customer's server owns the real Verify host and the API key; the SDK sends no
     * Authorization header. This is not `microblinkProxyUrl` (that remains ping/Baltazar only).
     */
    verifyApiBaseUrl?: string;
  }
>;

type RemoteWorker = Remote<BlinkIdVerifyWorkerProxy>;

/**
 * BlinkID Verify core.
 *
 * {@link BlinkIdVerifyCore.createScanningSession} returns a session that always has `submitResult`,
 * `prepareVerifyRequest`, and `setCameraSource`.
 *
 * @public
 */
export type BlinkIdVerifyCore = Simplify<
  Pick<RemoteWorker, "initBlinkIdVerify" | "reportPinglet" | "sendPinglets" | "terminate"> & {
    createScanningSession: (
      ...args: Parameters<RemoteWorker["createScanningSession"]>
    ) => Promise<RemoteScanningSession>;
    /**
     * Returns the hooks that Camera Manager runs camera access and frame extraction through.
     *
     * @internal
     */
    getCameraCaptureHooks: () => CameraCaptureHooks | undefined;
  }
>;

export type { RemoteScanningSession };

const STORAGE_KEY = "blinkid-verify-userid";

/** Created before the worker loads, so page code has less time to replace browser capture methods first. */
function createCoreCaptureLifecycle(): CaptureLifecycle | undefined {
  try {
    return createCaptureLifecycle();
  } catch {
    return undefined;
  }
}

/**
 * Creates and initializes a BlinkIdVerify core instance.
 *
 * Resolves `verifyApiBaseUrl` to an absolute URL on the main thread and passes that string to the worker.
 *
 * @param settings - Configuration for BlinkIdVerify initialization including license key and resources location
 * @param progressCallback - Optional callback for tracking resource download progress (WASM, data files)
 * @returns Promise that resolves with the initialized BlinkID Verify core
 * @throws Error if initialization fails
 */
export async function loadBlinkIdVerifyCore(
  settings: BlinkIdVerifyInitSettings,
  progressCallback?: ProgressStatusCallback,
): Promise<BlinkIdVerifyCore> {
  settings.resourcesLocation ??= window.location.href;

  const verifyApiBaseUrl = new URL(settings.verifyApiBaseUrl ?? window.location.origin, window.location.href)
    .toString()
    .replace(/\/+$/, "");

  const captureLifecycle = createCoreCaptureLifecycle();

  const remoteWorker = await createProxyWorker<BlinkIdVerifyWorkerProxy>(
    settings.resourcesLocation,
    "blinkid-verify-worker.js",
  );

  const workerSettings = {
    ...settings,
    userId: getUserId(STORAGE_KEY),
    verifyApiBaseUrl,
  };

  const proxyProgressCallback = progressCallback ? proxy(progressCallback) : undefined;

  try {
    await remoteWorker.initBlinkIdVerify(workerSettings, proxyProgressCallback);

    const core: BlinkIdVerifyCore = {
      initBlinkIdVerify: remoteWorker.initBlinkIdVerify,
      reportPinglet: remoteWorker.reportPinglet,
      sendPinglets: remoteWorker.sendPinglets,
      terminate: remoteWorker.terminate,
      createScanningSession: async (...args) =>
        attachCameraSource(await remoteWorker.createScanningSession(...args), captureLifecycle),
      getCameraCaptureHooks: () => captureLifecycle?.hooks,
    };

    return core;
  } catch (error) {
    void remoteWorker.terminate();

    throw new Error("Failed to initialize BlinkID Verify", {
      cause: error,
    });
  }
}
