/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

/* oxlint-disable solid/reactivity */

import {
  AnalyticService,
  DeviceInfo,
  DocumentRotation,
  type VerifyApiError,
  type BlinkIdVerifyProcessResult,
  type BlinkIdVerifySessionSettings,
  type Consent,
  type PingCameraInputInfoData,
  type ProcessResultWithBuffer,
  type RemoteScanningSession,
} from "@microblink/blinkid-verify-core";
import type { CameraManager, CameraPermission } from "@microblink/camera-manager/core";
import { FeedbackStabilizer } from "@microblink/feedback-stabilizer";
import {
  buildCameraAnalyticsKey,
  convertCameraInputToPingData,
  convertCameraToPingCamera,
  hasCameraListChanged,
} from "@microblink/ux-common/cameraAnalyticsMappers";
import { subscribeToDeviceOrientation } from "@microblink/ux-common/deviceOrientationAnalytics";
import { HapticFeedbackManager } from "@microblink/ux-common/hapticFeedback";
import { RafLoop } from "@microblink/ux-common/RafLoop";
import { invokeCallbacks, sleep } from "@microblink/ux-common/utils";
import {
  type ProgressTimerState,
  type ProgressTimerStatus,
  UxTimeoutHandler,
} from "@microblink/ux-common/UxTimeoutHandler";
import { debounce } from "perfect-debounce";

import {
  BlinkIdVerifyUiErrorStateKey,
  blinkIdVerifyUiErrorStateKeys,
  blinkIdVerifyUiIntroStateKeys,
  BlinkIdVerifyUiState,
  BlinkIdVerifyUiStateKey,
  BlinkIdVerifyUiStateMap,
  blinkIdVerifyUiStateMap,
  blinkIdVerifyUiStepSuccessKeys,
  getUiStateKey,
} from "./blinkid-verify-ui-state";
import { BlinkIdVerifyProcessingError } from "./BlinkIdVerifyProcessingError";
import type {
  CaptureCompletedCallback,
  CaptureResultResolver,
  VerifyOnScanningCompletionCallbacks,
} from "./capture-result-resolver";
import { createCaptureResultResolver } from "./capture-result-resolver";
import type { BlinkIdVerifyUxManagerOptions } from "./createBlinkIdVerifyUxManager";
import { ChainedUiStateProps, getChainedUiStateKey } from "./getChainedUiStateKey";
import { DocumentPagination, getDocumentPaginationType, getDocumentRotation } from "./ui-state-utils";
import { mapErrorStateKeyToAnalyticsType, type PingableErrorUiStateKey } from "./uxAnalyticsMappers";

type ProcessingLifecycleState = "ready" | "busy" | "terminal";

const requireConsentAcceptors = new WeakMap<BlinkIdVerifyUxManager, (consent: Consent) => void>();

/**
 * Records accepted `RequireConsent` and allows frame processing.
 *
 * Used by `BlinkIdVerifyConsentGate`. This is not part of the public manager API.
 */
export function acceptRequireConsent(manager: BlinkIdVerifyUxManager, consent: Consent): void {
  const accept = requireConsentAcceptors.get(manager);
  if (!accept) {
    return;
  }

  accept(consent);
  requireConsentAcceptors.delete(manager);
}

type BlinkIdVerifyTimeoutConfiguration = {
  /** Scanning-session timeout in ms. `null` disables it. */
  scanTimeoutMs: number | null;
  /** Barcode-only timeout in ms that starts on `FLIP_CARD`. */
  barcodeOnlyTimeoutMs: number;
};

const defaultBlinkIdVerifyTimeoutConfiguration: BlinkIdVerifyTimeoutConfiguration = {
  scanTimeoutMs: 10_000,
  barcodeOnlyTimeoutMs: 3_000,
};

export type BlinkIdVerifyProgressTimerStatus = ProgressTimerStatus;

export type BlinkIdVerifyProgressTimerState = ProgressTimerState;

/**
 * Live BlinkID Verify progress snapshot emitted from the UX manager RAF loop.
 *
 * Timer fields observe the existing scanning-session and barcode-only timeouts. They do not add BlinkID's inactivity,
 * per-side, or partially supported barcode timers.
 */
export type BlinkIdVerifyProgress = {
  /** Currently stabilized BlinkID Verify UI state key. */
  uiStateKey: BlinkIdVerifyUiStateKey;
  /** Remaining state for the scanning-session timeout. */
  scan: BlinkIdVerifyProgressTimerState;
  /** Remaining state for the barcode-only timeout that starts on `FLIP_CARD`. */
  barcodeOnly: BlinkIdVerifyProgressTimerState;
  /** Current camera playback state that starts and clears the scanning-session timeout. */
  playbackState: "idle" | "playback" | "capturing";
  /** Latest raw mapped BlinkID Verify UI key. */
  mappedUiStateKey: BlinkIdVerifyUiStateKey;
};

const invokeAsyncCallbacks = async <T extends unknown[]>(
  callbacks: Iterable<(...args: T) => void | Promise<void>>,
  name: string,
  ...args: T
): Promise<void> => {
  for (const callback of callbacks) {
    try {
      await callback(...args);
    } catch (error) {
      console.error(`Error in ${name} callback`, error);
    }
  }
};

/**
 * The BlinkIdVerifyUxManager class. This is the main class that manages the UX of the BlinkID Verify SDK. It is
 * responsible for handling the UI state, the timeout, the help tooltip, and the document class filter.
 */
export class BlinkIdVerifyUxManager {
  /** The camera manager. */
  readonly cameraManager: CameraManager;
  /** The scanning session. */
  readonly scanningSession: RemoteScanningSession;

  #uiState: BlinkIdVerifyUiState;

  /**
   * The current UI state. Updated internally by the RAF update loop. Read externally once at UI mount to seed the
   * initial Solid signal value; subsequent updates are delivered via `addOnUiStateChangedCallback`.
   */
  get uiState(): BlinkIdVerifyUiState {
    return this.#uiState;
  }

  /** Latest mapped candidate key before stabilizer applies it to the UI. */
  #mappedUiStateKey: BlinkIdVerifyUiStateKey;
  /**
   * The feedback stabilizer. Public to allow UI components to read scores, event queues, and call
   * restartCurrentStateTimer() for help-tooltip resets.
   */
  readonly feedbackStabilizer: FeedbackStabilizer<BlinkIdVerifyUiStateMap>;
  /** The session settings. Populated asynchronously from the scanning session. */
  readonly sessionSettings: BlinkIdVerifySessionSettings;
  /** Whether the demo overlay should be shown. Populated asynchronously from the scanning session. */
  readonly showDemoOverlay: boolean;
  /** Whether the production overlay should be shown. Populated asynchronously from the scanning session. */
  readonly showProductionOverlay: boolean;
  /** The device info. */
  readonly deviceInfo: DeviceInfo;

  #documentPagination?: DocumentPagination;
  #lastDocumentRotation?: DocumentRotation;
  #pendingIntroAnchorKey?: BlinkIdVerifyUiStateKey;
  #initialUiStateKey: BlinkIdVerifyUiStateKey = "INTRO_FRONT_PAGE";
  #firstProcessedFrameAt?: number;

  #barcodeOnlyTimeoutExceeded = false;

  /** Protects worker message channel from concurrent/terminal process calls. */
  #processingLifecycleState: ProcessingLifecycleState = "ready";
  /**
   * Identifies the capture whose completion handler may still be running.
   *
   * Reset and destroy bump it so that handler cannot force the lifecycle back to terminal after scanning has moved on.
   */
  #captureEpoch = 0;
  /**
   * Owns the scanning-session timeout (`null` disables it) and the barcode-only timeout that starts on `FLIP_CARD`, and
   * reports their live remaining time for progress snapshots.
   */
  #timeoutHandler = new UxTimeoutHandler<BlinkIdVerifyTimeoutConfiguration>({
    defaults: defaultBlinkIdVerifyTimeoutConfiguration,
    onTimeout: {
      onScanTimeout: () => this.#handleScanTimeout(),
      onBarcodeOnlyTimeout: () => {
        this.#barcodeOnlyTimeoutExceeded = true;
      },
    },
  });

  /** The callbacks for when the UI state changes. */
  #onUiStateChangedCallbacks = new Set<(uiState: BlinkIdVerifyUiState) => void>();
  /** The callbacks invoked with a lazy capture resolver after document capture. */
  #onCaptureCompletedCallbacks = new Set<CaptureCompletedCallback>();
  /** Automatic Verify API submit registrations. */
  #verifyOnScanningCompletionRegistrations = new Set<VerifyOnScanningCompletionCallbacks>();
  /** The callbacks for when a frame is processed. */
  #onFrameProcessCallbacks = new Set<(frameResult: ProcessResultWithBuffer) => void>();
  /** The callbacks for when an error occurs during processing. */
  #onErrorCallbacks = new Set<(errorState: BlinkIdVerifyProcessingError) => void>();
  /** The callbacks for BlinkID Verify progress snapshots emitted from the RAF loop. */
  #onProgressCallbacks = new Set<(progress: BlinkIdVerifyProgress) => void>();
  /** Consent handed to the session when the result payload is generated. */
  #consent?: Consent;
  /** `RequireConsent` blocks frame processing until {@link acceptRequireConsent} runs. */
  #awaitingConsent = false;
  /** Live camera currently published to the scanning session. Empty when no live camera is attached. */
  #liveCameraSource?: { videoElement: HTMLVideoElement; track: MediaStreamTrack };

  /** Clean up observers, store subscriptions and event listeners. */
  #cleanupCallbacks = new Set<() => void>();

  /** The haptic feedback manager. */
  #hapticFeedbackManager = new HapticFeedbackManager();
  /** The UX analytics service. */

  #analytics: AnalyticService;
  /** Tracks last reported camera hardware state. */
  #reportedCameraKeys = new Set<string>();
  /** Debounced wrapper around `#syncCameraInputToAnalytics` (300 ms). */
  #debouncedCameraInputSyncToAnalytics = debounce(() => {
    this.#syncCameraInputToAnalytics();
  }, 300);
  /** Throttled RAF loop that drives UI state updates at 30 FPS. */
  #rafLoop = new RafLoop(() => {
    this.feedbackStabilizer.tick();
    void this.#updateUiState(this.feedbackStabilizer.currentState.key);
    this.#emitProgress();
  }, 1000 / 30);

  /**
   * The constructor for the BlinkIdVerifyUxManager class.
   *
   * @param cameraManager - The camera manager.
   * @param scanningSession - The scanning session.
   * @param options - Optional manager configuration.
   */
  constructor(
    cameraManager: CameraManager,
    scanningSession: RemoteScanningSession,
    options: BlinkIdVerifyUxManagerOptions,
    sessionSettings: BlinkIdVerifySessionSettings,
    showDemoOverlay: boolean,
    showProductionOverlay: boolean,
    deviceInfo: DeviceInfo,
  ) {
    this.cameraManager = cameraManager;
    this.scanningSession = scanningSession;
    this.sessionSettings = sessionSettings;
    this.showDemoOverlay = showDemoOverlay;
    this.showProductionOverlay = showProductionOverlay;
    this.deviceInfo = deviceInfo;

    if (options.consentUxConfig.consentMode === "ProvideExternalConsent") {
      this.#consent = options.consentUxConfig.consent;
    } else if (options.consentUxConfig.consentMode === "RequireConsent") {
      this.#awaitingConsent = true;
      requireConsentAcceptors.set(this, (consent) => {
        this.#consent = consent;
        this.#awaitingConsent = false;
        this.#syncCameraSource();
      });
    }

    if (options.initialUiStateKey) {
      this.#initialUiStateKey = options.initialUiStateKey;
    }

    this.feedbackStabilizer = new FeedbackStabilizer(blinkIdVerifyUiStateMap, this.#initialUiStateKey);

    this.#uiState = this.feedbackStabilizer.currentState;

    this.#mappedUiStateKey = this.feedbackStabilizer.currentState.key;
    this.#pendingIntroAnchorKey = this.uiState.key;

    // Initialize analytics service with the scanning session's ping function
    this.#analytics = new AnalyticService({
      pingFn: (ping) => this.scanningSession.ping(ping),
      sendPingletsFn: () => this.scanningSession.sendPinglets(),
    });

    void this.#analytics.logDeviceInfo(this.deviceInfo);

    this.#setupObservers();
    this.#syncCameraSource();

    const removeFrameCaptureCallback = this.cameraManager.addFrameCaptureCallback(this.#frameCaptureCallback);

    const removeCameraManagerErrorCallback = this.cameraManager.addErrorCallback(this.#handleCameraManagerError);

    this.#cleanupCallbacks.add(removeFrameCaptureCallback);
    this.#cleanupCallbacks.add(removeCameraManagerErrorCallback);

    this.startUiUpdateLoop();
  }

  /** The currently applied UI state key. */
  get uiStateKey(): BlinkIdVerifyUiStateKey {
    return this.uiState.key;
  }

  /** Latest mapped candidate key before stabilization. */
  get mappedUiStateKey(): BlinkIdVerifyUiStateKey {
    return this.#mappedUiStateKey;
  }

  startUiUpdateLoop() {
    this.#rafLoop.start();
  }

  stopUiUpdateLoop() {
    this.#rafLoop.stop();
  }

  #setupObservers() {
    let previousPlaybackState: "idle" | "playback" | "capturing" | undefined;

    // clear timeout when we stop processing and add one when we start
    const unsubscribeCaptureState = this.cameraManager.subscribe(
      (s) => s.playbackState,
      (playbackState) => {
        console.debug(`⏯️ ${playbackState}`);
        const wasActive = previousPlaybackState !== undefined && previousPlaybackState !== "idle";
        const isActive = playbackState !== "idle";
        const isCaptureTransition = playbackState === "capturing" && previousPlaybackState !== "capturing";

        if (!wasActive && isActive) {
          void this.#analytics.logCameraStartedEvent();
          void this.#analytics.sendPinglets();
        } else if (wasActive && !isActive) {
          void this.#analytics.logCameraClosedEvent();
          void this.#analytics.sendPinglets();
        }

        if (isCaptureTransition && this.#pendingIntroAnchorKey === this.uiState.key) {
          this.feedbackStabilizer.restartCurrentStateTimer();
          this.#pendingIntroAnchorKey = undefined;
        }

        previousPlaybackState = playbackState;
        this.#syncCameraSource();
        if (this.getTimeoutDuration() === null) return;

        if (playbackState !== "capturing") {
          this.clearScanTimeout();
        } else {
          console.debug("🔁 continuing timeout");
          this.#setTimeout(this.uiState);
        }
      },
    );
    this.#cleanupCallbacks.add(unsubscribeCaptureState);

    const unsubscribeCameras = this.cameraManager.subscribe(
      (s) => s.cameras,
      (cameras) => {
        const nextCameraKeys = new Set(cameras.map((camera) => buildCameraAnalyticsKey(camera)));

        const state = this.cameraManager.getState();
        if (cameras.length === 0 && !state.videoElement) {
          // Camera manager is torn down; avoid sending empty hardware pings.
          this.#reportedCameraKeys = nextCameraKeys;
          return;
        }

        if (!hasCameraListChanged(nextCameraKeys, this.#reportedCameraKeys)) {
          return;
        }

        this.#reportedCameraKeys = nextCameraKeys;
        const pingCameras = cameras.map((camera) => convertCameraToPingCamera(camera));
        void this.#analytics.logHardwareCameraInfo(pingCameras);
      },
    );

    this.#cleanupCallbacks.add(unsubscribeCameras);

    const visibilityChangeCallback = () => {
      if (document.visibilityState === "hidden") {
        void this.#analytics.logAppMovedToBackgroundEvent();
      }
      void this.#analytics.sendPinglets();
    };

    document.addEventListener("visibilitychange", visibilityChangeCallback);

    this.#cleanupCallbacks.add(() => {
      document.removeEventListener("visibilitychange", visibilityChangeCallback);
    });

    const unsubscribeSelectedCamera = this.cameraManager.subscribe(
      (s) => s.selectedCamera,
      () => {
        this.#syncCameraInputToAnalytics();
        this.#syncCameraSource();
      },
    );

    this.#cleanupCallbacks.add(unsubscribeSelectedCamera);

    const unsubResizeVideo = this.cameraManager.subscribe(
      (s) => s.videoResolution,
      () => this.#scheduleCameraInputSyncToAnalytics(),
    );

    this.#cleanupCallbacks.add(unsubResizeVideo);

    const unsubExtractionArea = this.cameraManager.subscribe(
      (s) => s.extractionArea,
      () => this.#scheduleCameraInputSyncToAnalytics(),
    );

    this.#cleanupCallbacks.add(unsubExtractionArea);

    const unsubscribeCameraPermission = this.cameraManager.subscribe(
      (s) => s.cameraPermission,
      this.#handleCameraPermissionChange,
    );

    this.#cleanupCallbacks.add(unsubscribeCameraPermission);

    this.#cleanupCallbacks.add(this.#subscribeToDeviceOrientationAnalytics());

    const unsubTorch = this.cameraManager.subscribe(
      (state) => state.selectedCamera?.torchEnabled,
      (torchEnabled) => {
        if (torchEnabled === undefined) {
          return;
        }

        // trigger haptic feedback
        if (torchEnabled === true) {
          this.#hapticFeedbackManager.triggerShort();
        }

        void this.#analytics.logFlashlightState(torchEnabled);
      },
    );

    this.#cleanupCallbacks.add(unsubTorch);

    // We unsubscribe the video observer when the video element is removed from the DOM
    const unsubscribeVideoObserver = this.cameraManager.subscribe(
      (s) => s.videoElement,
      (videoElement) => {
        if (!videoElement) {
          console.debug("Removing camera manager subscriptions");
          this.destroy();
          return;
        }

        this.#syncCameraSource();
      },
    );

    this.#cleanupCallbacks.add(unsubscribeVideoObserver);

    this.#cleanupCallbacks.add(() => {
      this.stopUiUpdateLoop();
    });
  }

  /**
   * Publishes Camera Manager's current video element and active track.
   *
   * Guided and custom capture both use this manager. A missing track leaves the session source empty. `RequireConsent`
   * withholds the live camera until consent is accepted.
   */
  #syncCameraSource(): void {
    if (this.#awaitingConsent) {
      return;
    }

    const { videoElement, selectedCamera } = this.cameraManager.getState();
    const track = selectedCamera?.getVideoTrack();

    if (!videoElement || !track) {
      this.#detachCameraSource();
      return;
    }

    if (this.#liveCameraSource?.videoElement === videoElement && this.#liveCameraSource.track === track) {
      return;
    }

    this.#liveCameraSource = { videoElement, track };
    this.scanningSession.setCameraSource(videoElement, track);
  }

  /** Clears the session camera source, if this manager published one. */
  #detachCameraSource(): void {
    if (!this.#liveCameraSource) {
      return;
    }

    this.#liveCameraSource = undefined;
    this.scanningSession.setCameraSource(undefined, undefined);
  }

  #subscribeToDeviceOrientationAnalytics(): () => void {
    return subscribeToDeviceOrientation(
      (deviceOrientation) => {
        void this.#analytics.logDeviceOrientation(deviceOrientation);
      },
      (logMessage) => {
        void this.#analytics.logWarning(logMessage);
      },
    );
  }

  #handleCameraPermissionChange = (curr: CameraPermission, prev: CameraPermission) => {
    if (prev === undefined) {
      // startup
      if (curr === "granted") {
        console.debug("previously granted");
        void this.#analytics.logCameraPermissionCheck(true);
      } else if (curr === "denied") {
        console.debug("previously blocked");
        void this.#analytics.logCameraPermissionCheck(false);
      } else if (curr === "prompt") {
        console.debug("Waiting for user response");
        void this.#analytics.logCameraPermissionCheck(false);
        void this.#analytics.logCameraPermissionRequest();
      }
    }

    if (prev === "prompt") {
      if (curr === "granted") {
        console.debug("user granted permission");
        void this.#analytics.logCameraPermissionUserResponse(true);
      } else if (curr === "denied") {
        console.debug("user denied permission");
        void this.#analytics.logCameraPermissionUserResponse(false);
      }
    }

    if (prev === "denied") {
      if (curr === "granted") {
        console.debug("user gave permission in browser settings");
      } else if (curr === "prompt") {
        console.debug("retrying for camera permission");
        void this.#analytics.logCameraPermissionCheck(false);
        void this.#analytics.logCameraPermissionRequest();
      } else if (curr === undefined) {
        console.debug("user reset permission");
      }
    }

    if (prev === "granted") {
      if (curr === "denied") {
        console.debug("user revoked permission");
      } else if (curr === "prompt") {
        console.debug("user reset permission after granting v1");
      }
    }

    void this.#analytics.sendPinglets();
  };

  #syncCameraInputToAnalytics(): void {
    const cameraInputInfo = this.#buildCameraInputPingData();
    if (!cameraInputInfo) {
      return;
    }
    void this.#analytics.logCameraInputInfo(cameraInputInfo);
  }

  #scheduleCameraInputSyncToAnalytics(): void {
    void this.#debouncedCameraInputSyncToAnalytics();
  }

  #clearCameraInputAnalyticsSync(): void {
    this.#debouncedCameraInputSyncToAnalytics.cancel();
  }

  #buildCameraInputPingData(): PingCameraInputInfoData | undefined {
    const state = this.cameraManager.getState();
    if (!state.selectedCamera || !state.videoResolution) {
      return undefined;
    }
    return convertCameraInputToPingData(state.selectedCamera, state.videoResolution, state.extractionArea);
  }

  /** Returns the timeout duration in ms. Null if timeout won't be triggered ever. */
  getTimeoutDuration(): number | null {
    return this.#timeoutHandler.getConfiguration().scanTimeoutMs;
  }

  #buildProgress = (): BlinkIdVerifyProgress => {
    return {
      uiStateKey: this.uiState.key,
      scan: this.#timeoutHandler.getTimerState("scanTimeoutMs"),
      barcodeOnly: this.#timeoutHandler.getTimerState("barcodeOnlyTimeoutMs"),
      playbackState: this.cameraManager.getState().playbackState,
      mappedUiStateKey: this.#mappedUiStateKey,
    };
  };

  #emitProgress = () => {
    if (this.#onProgressCallbacks.size === 0) {
      return;
    }

    invokeCallbacks(this.#onProgressCallbacks, this.#buildProgress(), "onProgress");
  };

  /**
   * Gets the haptic feedback manager instance.
   *
   * @returns The haptic feedback manager
   */
  getHapticFeedbackManager(): HapticFeedbackManager {
    return this.#hapticFeedbackManager;
  }

  /**
   * Enable or disable haptic feedback.
   *
   * @param enabled - Whether haptic feedback should be enabled
   */
  setHapticFeedbackEnabled(enabled: boolean): void {
    this.#hapticFeedbackManager.setEnabled(enabled);
  }

  /**
   * Check if haptic feedback is currently enabled.
   *
   * @returns True if haptic feedback is enabled
   */
  isHapticFeedbackEnabled(): boolean {
    return this.#hapticFeedbackManager.isEnabled();
  }

  /**
   * Check if haptic feedback is supported by the current browser/device.
   *
   * @returns True if haptic feedback is supported
   */
  isHapticFeedbackSupported(): boolean {
    return this.#hapticFeedbackManager.isSupported();
  }

  /**
   * Gets the analytics service for tracking UX events.
   *
   * @returns The UX analytics service
   */
  get analytics(): AnalyticService {
    return this.#analytics;
  }

  /**
   * Adds a callback function to be executed when the UI state changes.
   *
   * @example
   *   const cleanup = manager.addOnUiStateChangedCallback((newState) => {
   *     console.log("UI state changed to:", newState);
   *   });
   *
   *   cleanup();
   *
   * @param callback - Function to be called when UI state changes. Receives the new UI state as parameter.
   * @returns A cleanup function that removes the callback when called.
   */
  addOnUiStateChangedCallback(callback: (uiState: BlinkIdVerifyUiState) => void) {
    this.#onUiStateChangedCallbacks.add(callback);
    return () => {
      this.#onUiStateChangedCallbacks.delete(callback);
    };
  }

  /**
   * Registers a callback invoked after document capture with a lazy {@link CaptureResultResolver}.
   *
   * Runs after the capture success animation and does not wait for the Verify API. Hosts can tear down scanning UI
   * here. Capture itself does not copy session results or submit to the Verify API; call resolver methods for the data
   * you need. If {@link BlinkIdVerifyUxManager.verifyOnScanningCompletion} is also registered, keep the session alive
   * until those success or error callbacks run.
   *
   * @example
   *   const cleanup = manager.addOnCaptureCompletedCallback(async (resolver) => {
   *     const result = await resolver.getCaptureResult();
   *     console.log(result.typedPayload);
   *   });
   *
   *   cleanup();
   *
   * @param callback - Called with a resolver bound to this capture.
   * @returns A cleanup function that removes the callback.
   */
  addOnCaptureCompletedCallback(callback: CaptureCompletedCallback) {
    this.#onCaptureCompletedCallbacks.add(callback);
    return () => {
      this.#onCaptureCompletedCallbacks.delete(callback);
    };
  }

  /**
   * Submits the captured session to the Verify API when scanning completes, then invokes success or error callbacks.
   *
   * Submit starts after the capture success animation. {@link BlinkIdVerifyUxManager.addOnCaptureCompletedCallback} runs
   * first and does not wait for the network; these success or error callbacks run when submit settles. Keep the session
   * alive until then if both APIs are used. Network submit is available on every session. The SDK posts to the base URL
   * configured at core init and sends no API key.
   *
   * API failures are delivered to `onError` with the same resolver. From `onError`, call
   * {@link CaptureResultResolver.verifyCaptureResult} again to resubmit that capture while the scanning session is still
   * alive. That later call is not delivered to `onSuccess`.
   *
   * @example
   *   const cleanup = manager.verifyOnScanningCompletion({
   *     onSuccess: (apiResult) => {
   *       console.log(apiResult);
   *     },
   *     onError: async (error, resolver) => {
   *       console.error(error);
   *       const retry = await resolver.verifyCaptureResult();
   *       if (!retry.ok) {
   *         console.error(retry.error);
   *       }
   *     },
   *   });
   *
   *   cleanup();
   *
   * @param callbacks - `onSuccess` receives the API result and capture resolver. `onError` receives a
   *   {@link VerifyApiError} and the capture resolver. The client chooses whether to resubmit.
   * @returns A cleanup function that removes both callbacks.
   */
  verifyOnScanningCompletion(callbacks: VerifyOnScanningCompletionCallbacks) {
    this.#verifyOnScanningCompletionRegistrations.add(callbacks);
    return () => {
      this.#verifyOnScanningCompletionRegistrations.delete(callbacks);
    };
  }

  /**
   * Registers a callback function to be called when a frame is processed.
   *
   * @example
   *   const cleanup = manager.addOnFrameProcessCallback((frameResult) => {
   *     console.log("Frame processed:", frameResult);
   *   });
   *
   *   // Later, to remove the callback:
   *   cleanup();
   *
   * @param callback - A function that will be called with the frame analysis result.
   * @returns A cleanup function that, when called, will remove the registered
   * callback.
   */
  addOnFrameProcessCallback(callback: (frameResult: ProcessResultWithBuffer) => void) {
    this.#onFrameProcessCallbacks.add(callback);
    return () => {
      this.#onFrameProcessCallbacks.delete(callback);
    };
  }

  /**
   * Registers a callback function to be called when an error occurs during processing.
   *
   * @example
   *   const cleanup = manager.addOnErrorCallback((error) => {
   *     console.error("Processing error:", error);
   *   });
   *
   *   // Later, to remove the callback:
   *   cleanup();
   *
   * @param callback - A function that will be called with the error state.
   * @returns A cleanup function that, when called, will remove the registered
   * callback.
   */
  addOnErrorCallback(callback: (errorState: BlinkIdVerifyProcessingError) => void) {
    this.#onErrorCallbacks.add(callback);
    return () => {
      this.#onErrorCallbacks.delete(callback);
    };
  }

  /**
   * Registers a callback function to receive BlinkID Verify progress snapshots.
   *
   * @example
   *   const cleanup = manager.addOnProgressCallback((progress) => {
   *     console.log("BlinkID Verify progress:", progress);
   *   });
   *
   *   // Later, to remove the callback:
   *   cleanup();
   *
   * @param callback - A function that will be called with progress data from the internal 30 FPS RAF loop.
   * @returns A cleanup function that, when called, will remove the registered callback.
   */
  addOnProgressCallback(callback: (progress: BlinkIdVerifyProgress) => void) {
    this.#onProgressCallbacks.add(callback);
    return () => {
      this.#onProgressCallbacks.delete(callback);
    };
  }

  /**
   * Invokes the onError callbacks.
   *
   * @param errorState - The error state.
   */
  #invokeOnErrorCallbacks = (errorState: BlinkIdVerifyProcessingError) => {
    this.#hapticFeedbackManager.triggerLong();
    invokeCallbacks(this.#onErrorCallbacks, errorState, "onError");
  };

  /**
   * Invokes the onFrameProcess callbacks.
   *
   * @param frameResult - The frame result.
   */
  #invokeOnFrameProcessCallbacks = (frameResult: ProcessResultWithBuffer) => {
    invokeCallbacks(this.#onFrameProcessCallbacks, frameResult, "onFrameProcess");
  };

  /**
   * Invokes the onUiStateChanged callbacks.
   *
   * @param uiState - The UI state.
   */
  #invokeOnUiStateChangedCallbacks = (uiState: BlinkIdVerifyUiState) => {
    invokeCallbacks(this.#onUiStateChangedCallbacks, uiState, "onUiStateChanged");
  };

  /**
   * Sets the duration after which the scanning session will timeout. The timeout can occur in various scenarios and may
   * be restarted by different scanning events.
   *
   * @param duration The timeout duration in milliseconds. If null, timeout won't be triggered ever.
   * @throws {Error} Throws an error if duration is less than or equal to 0 when not null.
   */
  setTimeoutDuration(duration: number | null) {
    if (duration !== null && duration <= 0) {
      throw new Error("Timeout duration must be greater than 0");
    }

    this.#timeoutHandler.setConfiguration({ scanTimeoutMs: duration });
  }

  /**
   * Sets the timeout for the scanning session.
   *
   * @param uiState - The UI state.
   */
  #setTimeout = (uiState: BlinkIdVerifyUiState) => {
    if (this.getTimeoutDuration() === null) {
      console.debug("⏳🟢 timeout duration is null, not starting timeout");
      return;
    }

    console.debug(`⏳🟢 starting timeout for ${uiState.key}`);
    this.#timeoutHandler.start("scanTimeoutMs");
  };

  #handleScanTimeout() {
    console.debug("⏳🟢 timeout triggered");
    this.cameraManager.stopFrameCapture();

    this.#invokeOnErrorCallbacks("timeout");

    void this.#analytics.logStepTimeoutEvent();
    void this.#analytics.sendPinglets();

    // reset the scanning session, but don't continue
    void this.resetScanningSession(false);
  }

  /**
   * Handles haptic feedback based on UI state changes.
   *
   * @param uiStateKey - The new UI state key
   */
  #handleHapticFeedback = (uiStateKey: BlinkIdVerifyUiStateKey) => {
    if (uiStateKey === "PAGE_CAPTURED") {
      this.#hapticFeedbackManager.triggerShort();
      return;
    }

    // Final success state (document fully captured)
    if (uiStateKey === "DOCUMENT_CAPTURED") {
      this.#hapticFeedbackManager.triggerLong();
      return;
    }

    // Error states (excluding unsupported document which is handled separately)
    if (
      uiStateKey !== "UNSUPPORTED_DOCUMENT" &&
      blinkIdVerifyUiErrorStateKeys.includes(uiStateKey as BlinkIdVerifyUiErrorStateKey)
    ) {
      this.#hapticFeedbackManager.triggerShort();
      return;
    }
  };

  /**
   * The frame capture callback. This is the main function that is called when a new frame is captured. It is
   * responsible for processing the frame and updating the UI state.
   *
   * @param imageData - The image data.
   * @returns The processed frame's ArrayBuffer, or undefined if not applicable.
   */
  #frameCaptureCallback = async (imageData: ImageData): Promise<ArrayBuffer | void> => {
    if (this.#awaitingConsent || this.#processingLifecycleState === "terminal") {
      return;
    }

    if (this.#processingLifecycleState === "busy") {
      console.debug("🚦🔴 Thread is busy, skipping frame capture");
      return;
    }

    this.#processingLifecycleState = "busy";

    try {
      const processResult = await this.scanningSession.process(imageData);

      if (processResult.arrayBuffer.byteLength === 0) {
        console.warn("scanningSession.process did not return ownership of the array buffer!");
      }

      /**
       * This should not happen. The processing should stop after the document has been captured, or after the result
       * has been retrieved.
       *
       * @see BlinkIdVerifySessionErrorType
       */
      if ("error" in processResult) {
        console.warn("session process error:", processResult.error);
        return processResult.arrayBuffer;
      }

      if (!this.#firstProcessedFrameAt) {
        this.#firstProcessedFrameAt = performance.now();

        void this.#analytics.sendPinglets();
      }

      this.#lastDocumentRotation = getDocumentRotation(processResult);
      this.#documentPagination = getDocumentPaginationType(processResult);

      const mappedUiStateKey = this.#getMappedUiStateKey(processResult);

      // stop/resume side-effects remain on frame processing path
      this.#handleProcessResultSideEffects(mappedUiStateKey);

      // invoke user callbacks
      this.#invokeOnFrameProcessCallbacks(processResult);

      // fills the stabilizer event queue on the video frame, RAF handles updates
      // Ingest immediately to avoid an extra manager queue layer.
      if (mappedUiStateKey) {
        this.#mappedUiStateKey = mappedUiStateKey;
        this.feedbackStabilizer.ingest(mappedUiStateKey);
      }

      return processResult.arrayBuffer;
    } catch (error) {
      await this.#analytics.logErrorEvent({
        origin: "ux.frameCapture",
        error,
        errorType: "NonFatal",
      });
      await this.#analytics.sendPinglets();
    } finally {
      if (this.#processingLifecycleState === "busy") {
        this.#processingLifecycleState = "ready";
      }
    }
  };

  #handleProcessResultSideEffects = (mappedUiStateKey?: BlinkIdVerifyUiStateKey): void => {
    if (!mappedUiStateKey) {
      return;
    }

    if (this.#barcodeOnlyTimeoutExceeded) {
      void this.scanningSession.allowBarcodeStep();
    }

    if ((blinkIdVerifyUiStepSuccessKeys as readonly BlinkIdVerifyUiStateKey[]).includes(mappedUiStateKey)) {
      // stop frame processing on success states
      console.debug("🛑 stop processing", mappedUiStateKey);
      this.cameraManager.stopFrameCapture();

      void this.#analytics.sendPinglets();
      if (mappedUiStateKey === "DOCUMENT_CAPTURED") {
        this.#processingLifecycleState = "terminal";
      }
    }
  };

  #handleCameraManagerError = (error: Error) => {
    void this.#analytics.logErrorEvent({
      origin: "cameraManager.error",
      error,
      errorType: "NonFatal",
    });
    void this.#analytics.sendPinglets();
  };

  #getMappedUiStateKey = (processResult: BlinkIdVerifyProcessResult) => {
    if (!this.sessionSettings || "error" in processResult) {
      return undefined;
    }
    return getUiStateKey(processResult);
  };

  /** Updates the UI state from the uiStateKey */
  #updateUiState = async (uiStateKey: BlinkIdVerifyUiStateKey) => {
    // Skip UI update if the state is the same
    if (uiStateKey === this.uiState.key) {
      return;
    }

    console.debug(`🔄 UI State changed: ${this.uiState.key} -> ${uiStateKey}`);

    const newUiState = blinkIdVerifyUiStateMap[uiStateKey];

    this.#uiState = newUiState;

    // Unsupported document is stabilized on purpose to prevent one-off errors.
    // This state should not update the spinner + user guidance message, only
    // open the unsupported-document modal via the error callback.
    if (uiStateKey === "UNSUPPORTED_DOCUMENT") {
      // handle UNSUPPORTED_DOCUMENT
      console.debug("🔴 Unsupported document");
      this.#invokeOnErrorCallbacks("unsupported_document");
      return;
    }

    // Log error analytics when UI state changes to an error state (not in processing loop)
    if (blinkIdVerifyUiErrorStateKeys.includes(uiStateKey as BlinkIdVerifyUiErrorStateKey)) {
      const errorKey = uiStateKey as PingableErrorUiStateKey;
      void this.#analytics.logErrorMessageEvent(mapErrorStateKeyToAnalyticsType(errorKey));
    }

    // Trigger haptic feedback based on UI state changes
    this.#handleHapticFeedback(newUiState.key);

    this.#invokeOnUiStateChangedCallbacks(newUiState);
    await this.#handleUiStateUpdates(newUiState);
    this.#queueNextChainedUiState(newUiState.key);
  };

  #queueNextChainedUiState = (previousUiStateKey: BlinkIdVerifyUiStateKey) => {
    if (!this.#documentPagination) {
      return;
    }

    const chainedUiProps: ChainedUiStateProps = {
      previousUiStateKey,
      paginationType: this.#documentPagination,
      rotation: this.#lastDocumentRotation,
    };

    const chainedUiStateKey = getChainedUiStateKey(chainedUiProps);

    if (!chainedUiStateKey) {
      return;
    }

    this.feedbackStabilizer.ingest(chainedUiStateKey);
  };

  /**
   * Handles side effects triggered by a UI state transition: restarts the scan timeout, resumes frame capture on intro
   * states, and delivers a capture resolver on DOCUMENT_CAPTURED.
   *
   * @param uiState - The UI state.
   */
  #handleUiStateUpdates = async (uiState: BlinkIdVerifyUiState) => {
    if (this.getTimeoutDuration() !== null && uiState.key !== "DOCUMENT_CAPTURED") {
      this.#setTimeout(uiState);
    }

    // handle resuming processing on intro states
    if ((blinkIdVerifyUiIntroStateKeys as readonly BlinkIdVerifyUiStateKey[]).includes(uiState.key)) {
      this.#pendingIntroAnchorKey = uiState.key;
      void this.cameraManager.startFrameCapture();
    }

    if (
      uiState.key === "FLIP_CARD" &&
      !this.#barcodeOnlyTimeoutExceeded &&
      this.#timeoutHandler.getTimerState("barcodeOnlyTimeoutMs").status === "idle"
    ) {
      this.#timeoutHandler.start("barcodeOnlyTimeoutMs");
    }

    // handle DOCUMENT_CAPTURED
    if (uiState.key === "DOCUMENT_CAPTURED") {
      const captureEpoch = this.#captureEpoch;
      console.debug("Handling DOCUMENT_CAPTURED state from #handleUiStateChange");
      // Scanning is complete — cancel any running timeout before the animation sleep
      // to prevent it from firing and triggering a spurious reset during result retrieval.
      this.clearScanTimeout();
      try {
        await sleep(uiState.minDuration); // allow checkbox success animation to play out
        if (captureEpoch !== this.#captureEpoch) {
          return;
        }
        await this.#deliverCaptureResult();
      } catch (err) {
        if (captureEpoch !== this.#captureEpoch) {
          return;
        }
        console.error("Failed to retrieve scan result after document capture:", err);
        this.#invokeOnErrorCallbacks("result_retrieval_failed");

        void this.#analytics.sendPinglets();
      } finally {
        // A reset from a capture or Verify API callback has already started a new scan.
        if (captureEpoch === this.#captureEpoch) {
          this.#processingLifecycleState = "terminal";
        }
      }
    }
  };

  #createCaptureResultResolver(): CaptureResultResolver {
    return createCaptureResultResolver(this.scanningSession, () => this.#consent);
  }

  #deliverCaptureResult = async () => {
    const resolver = this.#createCaptureResultResolver();
    const registrations =
      this.#verifyOnScanningCompletionRegistrations.size > 0
        ? [...this.#verifyOnScanningCompletionRegistrations]
        : undefined;
    const verifyPromise = registrations ? resolver.verifyCaptureResult() : undefined;

    if (this.#onCaptureCompletedCallbacks.size > 0) {
      await invokeAsyncCallbacks([...this.#onCaptureCompletedCallbacks], "onCaptureCompleted", resolver);
    }

    if (!verifyPromise || !registrations) {
      return;
    }

    const outcome = await verifyPromise;
    if (outcome.ok) {
      await invokeAsyncCallbacks(
        registrations.map((registration) => registration.onSuccess),
        "verifyOnScanningCompletionSuccess",
        outcome.result,
        resolver,
      );
      return;
    }

    await invokeAsyncCallbacks(
      registrations.map((registration) => registration.onError),
      "verifyOnScanningCompletionError",
      outcome.error,
      resolver,
    );
  };

  /** Returns the initial UI state key used when resetting UX state. */
  getInitialUiStateKey() {
    return this.#initialUiStateKey;
  }

  /**
   * Overrides the initial UI state key.
   *
   * @param uiStateKey - The UI state key to use as manager initial state.
   * @param applyImmediately - If true, immediately applies and emits this state.
   */
  setInitialUiStateKey(uiStateKey: BlinkIdVerifyUiStateKey, applyImmediately = false) {
    this.#initialUiStateKey = uiStateKey;
    if (applyImmediately) {
      this.#resetUiState(uiStateKey);
    }
  }

  #invalidateCaptureCompletion() {
    this.#captureEpoch += 1;
  }

  /** Resets the feedback stabilizer and invokes the onUiStateChanged callbacks. */
  #resetUiState = (uiStateKey: BlinkIdVerifyUiStateKey = this.#initialUiStateKey) => {
    this.#invalidateCaptureCompletion();
    this.feedbackStabilizer.reset(uiStateKey);
    this.#uiState = this.feedbackStabilizer.currentState;
    this.#mappedUiStateKey = this.uiState.key;
    this.#processingLifecycleState = "ready";
    this.#pendingIntroAnchorKey = uiStateKey;
    this.#firstProcessedFrameAt = undefined;
    this.#invokeOnUiStateChangedCallbacks(this.uiState);
  };

  /** Clears the scanning session timeout. */
  clearScanTimeout() {
    if (this.#timeoutHandler.getTimerState("scanTimeoutMs").status !== "running") {
      return;
    }

    console.debug("⏳🔴 clearing timeout");
    this.#timeoutHandler.reset("scanTimeoutMs");
  }

  /**
   * Resets the scanning session.
   *
   * @param startFrameCapture Whether to start frame processing.
   */
  async resetScanningSession(startFrameCapture = true) {
    console.debug("🔁 Resetting scanning session");
    this.clearScanTimeout();
    this.#resetUiState();

    await this.scanningSession.reset();

    if (startFrameCapture) {
      // Check if camera is active before starting frame capture
      if (!this.cameraManager.isActive) {
        await this.cameraManager.startCameraStream();
      }
      await this.cameraManager.startFrameCapture();
    }
  }

  clearUserCallbacks() {
    console.debug("🧹 Clearing all BlinkIdVerifyUxManager user callbacks");

    this.#onUiStateChangedCallbacks.clear();
    this.#onCaptureCompletedCallbacks.clear();
    this.#verifyOnScanningCompletionRegistrations.clear();
    this.#onFrameProcessCallbacks.clear();
    this.#onErrorCallbacks.clear();
    this.#onProgressCallbacks.clear();
  }

  cleanupAllObservers() {
    console.debug("🧹 Removing all BlinkIdVerifyUxManager observers");
    this.#clearCameraInputAnalyticsSync();
    this.#cleanupCallbacks.forEach((cleanup) => cleanup());
    this.#cleanupCallbacks.clear();
  }

  /**
   * Resets the BlinkIdVerifyUxManager. Clears all callbacks.
   *
   * Does not reset the camera manager or the scanning session.
   */
  reset() {
    console.debug("🔁 Resetting BlinkIdVerifyUxManager");
    this.#invalidateCaptureCompletion();
    this.clearScanTimeout();
    this.#clearCameraInputAnalyticsSync();
    this.#processingLifecycleState = "ready";
    this.clearUserCallbacks();
    this.#timeoutHandler.reset("barcodeOnlyTimeoutMs");
    this.#barcodeOnlyTimeoutExceeded = false;
  }

  /**
   * Fully tears down the BlinkIdVerifyUxManager. Stops frame processing, cancels the scan timeout, removes all
   * subscriptions and the RAF loop, and clears all registered callbacks. Should be called when the manager is no longer
   * needed.
   *
   * Does not stop the camera stream or delete the scanning session.
   */
  destroy() {
    console.debug("💥 Destroying BlinkIdVerifyUxManager");
    this.#detachCameraSource();
    this.#invalidateCaptureCompletion();
    this.#processingLifecycleState = "terminal";
    this.#awaitingConsent = false;
    requireConsentAcceptors.delete(this);
    this.clearScanTimeout();
    this.#timeoutHandler.reset("barcodeOnlyTimeoutMs");
    this.#barcodeOnlyTimeoutExceeded = false;
    this.cleanupAllObservers();
    this.clearUserCallbacks();
  }
}
