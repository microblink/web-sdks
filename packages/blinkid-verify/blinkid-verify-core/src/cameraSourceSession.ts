/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { Ping } from "@microblink/analytics/ping";
import type {
  BlinkIdVerifySessionResult,
  BlinkIdVerifySessionSettings,
  Consent,
  PreparedVerifyRequest,
  ResultDataMode,
  VerifyApiResult,
} from "@microblink/blinkid-verify-wasm";
import {
  createCaptureRuntime,
  type CameraCaptureHooks,
  type CaptureLifecycle,
  type CaptureRuntime,
} from "@microblink/blinkid-verify-wasm/browser";
import type { ProcessResultWithBuffer, WorkerScanningSession } from "@microblink/blinkid-verify-worker";
import type { Remote } from "comlink";

/**
 * Scanning session returned by {@link loadBlinkIdVerifyCore}.
 *
 * Includes `submitResult`, `prepareVerifyRequest`, and {@link RemoteScanningSession.setCameraSource}.
 */
export class RemoteScanningSession {
  readonly #session: Remote<WorkerScanningSession>;
  readonly #captureLifecycle: CaptureLifecycle | undefined;
  readonly #runtime: CaptureRuntime<ProcessResultWithBuffer>;
  #cameraSourceSet = false;

  /**
   * @param session - Worker scanning session.
   * @param captureLifecycle - Capture lifecycle shared by the sessions of one core. Attempts on it do not overlap.
   * @internal
   */
  constructor(session: Remote<WorkerScanningSession>, captureLifecycle?: CaptureLifecycle) {
    this.#session = session;
    this.#captureLifecycle = captureLifecycle;
    this.#runtime = createCaptureRuntime({ captureLifecycle, transport: session });
  }

  /**
   * Returns the hooks that Camera Manager runs camera access and frame extraction through.
   *
   * @returns The capture hooks, or `undefined` when the capture lifecycle could not be created.
   * @internal
   */
  getCameraCaptureHooks(): CameraCaptureHooks | undefined {
    return this.#captureLifecycle?.hooks;
  }

  /**
   * Attaches the live camera element and track to the session.
   *
   * Call it before the first {@link RemoteScanningSession.process} call and again whenever the camera changes. Pass
   * `undefined` for both arguments when no live camera is attached.
   *
   * @param videoElement - Live camera element, or `undefined` without a live camera.
   * @param track - Live camera track, or `undefined` without a live camera.
   */
  setCameraSource(videoElement: HTMLVideoElement | undefined, track: MediaStreamTrack | undefined): void {
    this.#cameraSourceSet = true;
    this.#runtime.setCameraSource(videoElement, track);
  }

  /**
   * Processes one camera frame.
   *
   * The frame is transferred to the worker, so `image.data` is detached after the call.
   *
   * @param image - Frame to process.
   * @returns The document process result, including the transferred frame buffer. Rejects when
   *   {@link RemoteScanningSession.setCameraSource} has not been called yet.
   */
  process(image: ImageData): Promise<ProcessResultWithBuffer> {
    if (!this.#cameraSourceSet) {
      return Promise.reject(
        new Error(
          "Call setCameraSource before process. Pass undefined for both arguments when no live camera is attached.",
        ),
      );
    }

    return this.#runtime.process(image);
  }

  /**
   * Generates the session result.
   *
   * @param consent - Consent included in the generated payload.
   * @param resultDataMode - Controls whether typed payload data is included.
   * @returns The generated session result.
   */
  getResult(consent?: Consent, resultDataMode?: ResultDataMode): Promise<BlinkIdVerifySessionResult> {
    this.#runtime.finish();

    return this.#session.getResult(consent, resultDataMode);
  }

  /**
   * Assembles a Verify request from the captured session.
   *
   * @param consent - Consent included in the generated payload.
   * @returns The prepared Verify request.
   */
  prepareVerifyRequest(consent?: Consent): Promise<PreparedVerifyRequest> {
    this.#runtime.finish();

    return this.#session.prepareVerifyRequest(consent);
  }

  /**
   * Submits the captured session to the Verify API.
   *
   * @param consent - Consent included in the generated payload.
   * @returns The Verify API result.
   */
  submitResult(consent?: Consent): Promise<VerifyApiResult> {
    this.#runtime.finish();

    return this.#session.submitResult(consent);
  }

  /**
   * Returns the session settings.
   *
   * @returns The session settings.
   */
  getSettings(): Promise<BlinkIdVerifySessionSettings> {
    return this.#session.getSettings();
  }

  /**
   * Returns the session ID required by the BlinkID Verify Cloud API.
   *
   * @returns The session ID.
   */
  getSessionId(): Promise<string> {
    return this.#session.getSessionId();
  }

  /**
   * Reports whether the demo overlay is shown.
   *
   * @returns Whether the demo overlay is shown.
   */
  showDemoOverlay(): Promise<boolean> {
    return this.#session.showDemoOverlay();
  }

  /**
   * Reports whether the production overlay is shown.
   *
   * @returns Whether the production overlay is shown.
   */
  showProductionOverlay(): Promise<boolean> {
    return this.#session.showProductionOverlay();
  }

  /** Allows barcode scanning to continue when the barcode was unreadable. */
  allowBarcodeStep(): Promise<void> {
    return this.#session.allowBarcodeStep();
  }

  /**
   * Queues a pinglet for this session.
   *
   * @param ping - Pinglet to report.
   */
  ping(ping: Ping): Promise<void> {
    return this.#session.ping(ping);
  }

  /** Sends queued pinglets. */
  sendPinglets(): Promise<void> {
    return this.#session.sendPinglets();
  }

  /** Resets the scanning session. */
  reset(): Promise<void> {
    return this.#runtime.reset();
  }

  /** Releases the scanning session. */
  delete(): Promise<void> {
    this.#runtime.dispose();

    return this.#session.delete();
  }

  /**
   * Reports whether the Wasm session has been released.
   *
   * @returns Whether the session has been deleted.
   */
  isDeleted(): Promise<boolean> {
    return this.#session.isDeleted();
  }
}

/**
 * Wraps a worker scanning session with the bundled browser runtime.
 *
 * @param session - Worker scanning session created for this attempt.
 * @param captureLifecycle - Capture lifecycle of the core, when it could be created.
 * @returns Document session for that worker session.
 */
export function attachCameraSource(
  session: Remote<WorkerScanningSession>,
  captureLifecycle?: CaptureLifecycle,
): RemoteScanningSession {
  return new RemoteScanningSession(session, captureLifecycle);
}
