/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import {
  BlinkIdSessionSettingsInput,
  loadBlinkIdCore,
  type BlinkIdCore,
  type BlinkIdInitSettings,
  type PresetSessionSettings,
  type RedactionSettingsResolver,
} from "@microblink/blinkid-core";
import { createBlinkIdUxManager, type BlinkIdUxManagerOptions } from "@microblink/blinkid-ux-manager/core";
import { createBlinkIdFeedbackUi, type FeedbackUiOptions } from "@microblink/blinkid-ux-manager/ui";
import { CameraManager } from "@microblink/camera-manager/core";
import {
  type CameraManagerComponent,
  type CameraManagerUiOptions,
  createCameraManagerUi,
} from "@microblink/camera-manager/ui";
import { Simplify } from "type-fest";

import { SessionSettingsBuilder } from "./sessionSettingsBuilder";

export { SessionSettingsBuilder };

/** Initialization and mutually exclusive scanning configuration for the BlinkID component. */
export type BlinkIdScanningOptions<Mode extends "preset" | "settings" = "preset" | "settings"> = Omit<
  BlinkIdInitSettings,
  "scanningSettings"
> &
  Partial<Omit<BlinkIdSessionSettingsInput, "inputImageSource" | "scanningSettings" | "scanningMode">> &
  (Mode extends "preset"
    ? {
        presetScanningSettingsBuilder: (
          builder: SessionSettingsBuilder,
        ) => PresetSessionSettings | Promise<PresetSessionSettings>;
      }
    : {
        scanningSettings?: BlinkIdSessionSettingsInput["scanningSettings"];
        scanningMode?: BlinkIdSessionSettingsInput["scanningMode"];
      });

/**
 * Configuration options for creating a BlinkID component.
 *
 * This type combines options with core initialization and session settings. It allows customization of the UI elements,
 * localization, and scanning behavior.
 */
export type BlinkIdComponentOptions<Mode extends "preset" | "settings" = "preset" | "settings"> = Simplify<
  {
    /**
     * The HTML element where the BlinkID UI will be mounted. If not provided, the UI will be mounted to the document
     * body.
     */
    targetNode?: HTMLElement;

    /**
     * Customization options for the camera manager UI. Controls camera-related UI elements like the video feed
     * container and camera selection.
     */
    cameraManagerUiOptions?: Partial<CameraManagerUiOptions>;

    /** Customization options for the feedback UI. Controls the appearance and behavior of scanning feedback elements. */
    feedbackUiOptions?: Partial<FeedbackUiOptions>;

    /**
     * Customization options for BlinkID UX manager behavior. Controls headless UX flow details such as timeout
     * configuration.
     */
    uxManagerOptions?: Partial<BlinkIdUxManagerOptions>;

    /**
     * Resolves custom result redaction settings for the classified document.
     *
     * Return `null` or `undefined` to keep the SDK default redaction behavior.
     */
    redactionSettingsResolver?: RedactionSettingsResolver;
  } & BlinkIdScanningOptions<Mode>
>;

/** The BlinkId UX Manager type. */
export type BlinkIdUxManagerType = Awaited<ReturnType<typeof createBlinkIdUxManager>>;

/**
 * Represents the BlinkID component with all SDK instances and UI elements.
 *
 * @public
 */
export type BlinkIdComponent = {
  /** The BlinkID Core SDK instance. */
  blinkIdCore: BlinkIdCore;
  /** The Camera Manager instance. */
  cameraManager: CameraManager;
  /** The BlinkID UX Manager instance. */
  blinkIdUxManager: BlinkIdUxManagerType;
  /** The Camera Manager UI instance. */
  cameraUi: CameraManagerComponent;
  /** Destroys the BlinkID component and releases all resources. */
  destroy: () => Promise<void>;
  /** Adds a callback function to be called when a result is obtained. */
  addOnResultCallback: BlinkIdUxManagerType["addOnResultCallback"];
  /** Adds a callback function to be called when an error occurs. */
  addOnErrorCallback: BlinkIdUxManagerType["addOnErrorCallback"];
  /**
   * Adds a callback function to be called when a frame is processed.
   *
   * The callback receives the current `BlinkIdProcessResult`, `advanceToNextStep()` for custom scan-step advancement or
   * finishing once the frame contains all data your integration needs, `triggerStepTimeout()` for forcing the active
   * step through the timeout path, and `getLastFrame()` for reading the raw frame `ArrayBuffer`.
   */
  addOnFrameProcessCallback: BlinkIdUxManagerType["addOnFrameProcessCallback"];
  /**
   * Adds a callback function to be called when the UI state changes.
   *
   * The callback receives the stabilized visible `BlinkIdUiState`, including the current `key` and reticle metadata
   * used by the built-in feedback UI.
   */
  addOnUiStateChangedCallback: BlinkIdUxManagerType["addOnUiStateChangedCallback"];
  /** Adds a callback function to receive BlinkID progress snapshots. */
  addOnProgressCallback: BlinkIdUxManagerType["addOnProgressCallback"];
  /** Adds a document class filter function. */
  addDocumentClassFilter: BlinkIdUxManagerType["addDocumentClassFilter"];
  /** Adds a callback function to be called when a document is filtered. */
  addOnDocumentFilteredCallback: BlinkIdUxManagerType["addOnDocumentFilteredCallback"];
};

/**
 * Creates a BlinkID component with all necessary SDK instances and UI elements.
 *
 * This function initializes the complete BlinkID scanning system including:
 *
 * - BlinkID Core SDK for document processing
 * - Camera Manager for video capture and camera control
 * - UX Manager for coordinating scanning workflow
 * - Camera UI for video display and camera controls
 * - Feedback UI for scanning guidance and status
 *
 * The function sets up the entire scanning pipeline and returns a component object that provides access to all SDK
 * instances and destruction capabilities.
 *
 * @example
 *   ```typescript
 *   const blinkId = await createBlinkId({
 *     licenseKey: "your-license-key",
 *     targetNode: document.getElementById("blinkid-container"),
 *     uxManagerOptions: {
 *       timeoutConfiguration: {
 *         inactivityTimeoutMs: 15000,
 *         scanStepTimeoutMs: 90000,
 *         partiallySupportedBarcodeResolveTimeoutMs: 8000,
 *       },
 *     },
 *     feedbackUiOptions: {
 *       showOnboardingGuide: false,
 *     },
 *   });
 *
 *   // Add result callback
 *   blinkId.addOnResultCallback((result) => {
 *     console.log("Scanning result:", result);
 *   });
 *
 *   blinkId.addOnProgressCallback((progress) => {
 *     console.log("BlinkID progress:", progress.uiStateKey);
 *   });
 *
 *   // Clean up when done
 *   await blinkId.destroy();
 *   ```;
 *
 * @param options - Configuration options for the BlinkID component
 * @returns Promise that resolves to a BlinkIdComponent with all SDK instances and UI elements
 */
export function createBlinkId(options: BlinkIdComponentOptions<"preset">): Promise<BlinkIdComponent>;
export function createBlinkId(options: BlinkIdComponentOptions<"settings">): Promise<BlinkIdComponent>;
export async function createBlinkId(options: BlinkIdComponentOptions) {
  const {
    licenseKey,
    microblinkProxyUrl,
    targetNode,
    cameraManagerUiOptions,
    initialMemory,
    modelResourcesLocation,
    otaResources,
    resourceDownloadTimeoutMs,
    resourcesLocation,
    wasmVariant,
    redactionSettingsResolver,
    feedbackUiOptions,
    uxManagerOptions,
  } = options;
  let blinkIdCore: BlinkIdCore | undefined;
  let scanningSession: Awaited<ReturnType<BlinkIdCore["createScanningSession"]>> | undefined;
  let releaseCamera: (() => void) | undefined;

  try {
    // The scanning settings pick the modules to load, so a preset is built before the SDK loads.
    const { scanningSettings, ...sessionSettings } =
      "presetScanningSettingsBuilder" in options
        ? await options.presetScanningSettingsBuilder(new SessionSettingsBuilder())
        : { scanningSettings: options.scanningSettings, scanningMode: options.scanningMode };

    // we first initialize the direct API. This loads the WASM module and initializes the engine
    const initSettings: BlinkIdInitSettings = {
      licenseKey,
      microblinkProxyUrl,
      initialMemory,
      modelResourcesLocation,
      otaResources,
      resourceDownloadTimeoutMs,
      resourcesLocation,
      wasmVariant,
      scanningSettings,
    };

    blinkIdCore = await loadBlinkIdCore(initSettings);

    if (!blinkIdCore) {
      throw new Error("BlinkID core not initialized");
    }

    const loadedBlinkIdCore = blinkIdCore;

    scanningSession = redactionSettingsResolver
      ? await blinkIdCore.createScanningSession(sessionSettings, {
          redactionSettingsResolver,
        })
      : await blinkIdCore.createScanningSession(sessionSettings);

    // we create the camera manager
    const cameraManager = new CameraManager();
    releaseCamera = () => cameraManager.reset();

    // we create the UX manager
    const blinkIdUxManager = await createBlinkIdUxManager(cameraManager, scanningSession, uxManagerOptions);

    // this creates the UI and attaches it to the DOM
    const cameraUi = await createCameraManagerUi(cameraManager, targetNode, cameraManagerUiOptions);
    // Dismounting the UI also resets the camera manager.
    releaseCamera = () => cameraUi.dismount();

    const unsub = cameraManager.subscribe(
      (s) => s.playbackState,
      (state) => {
        if (state === "playback") {
          // this creates the feedback UI and attaches it to the camera UI
          createBlinkIdFeedbackUi(blinkIdUxManager, cameraUi, feedbackUiOptions ?? {});

          if (feedbackUiOptions?.showOnboardingGuide === false) {
            void cameraManager.startFrameCapture();
          }

          unsub(); // unsubscribe from the playback state
        }
      },
    );

    // selects the camera and starts the stream
    await cameraManager.startCameraStream();

    const destroy = async () => {
      cameraUi.dismount();
      try {
        await loadedBlinkIdCore.terminate();
      } catch (error) {
        console.warn(error);
      }
    };

    const returnObject: BlinkIdComponent = {
      blinkIdCore,
      cameraManager,
      blinkIdUxManager,
      cameraUi,
      destroy,
      addOnErrorCallback: blinkIdUxManager.addOnErrorCallback.bind(blinkIdUxManager),
      addOnUiStateChangedCallback: blinkIdUxManager.addOnUiStateChangedCallback.bind(blinkIdUxManager),
      addOnFrameProcessCallback: blinkIdUxManager.addOnFrameProcessCallback.bind(blinkIdUxManager),
      addOnProgressCallback: blinkIdUxManager.addOnProgressCallback.bind(blinkIdUxManager),
      addOnResultCallback: blinkIdUxManager.addOnResultCallback.bind(blinkIdUxManager),
      addOnDocumentFilteredCallback: blinkIdUxManager.addOnDocumentFilteredCallback.bind(blinkIdUxManager),
      addDocumentClassFilter: blinkIdUxManager.addDocumentClassFilter.bind(blinkIdUxManager),
    };

    return returnObject;
  } catch (error) {
    releaseCamera?.();

    if (blinkIdCore) {
      const data = {
        errorType: "Crash" as const,
        errorMessage: "sdk.createBlinkId: " + (error instanceof Error ? error.message : String(error)),
        stackTrace: error instanceof Error ? error.stack : undefined,
      };

      try {
        await blinkIdCore.reportPinglet({
          schemaName: "ping.error",
          schemaVersion: "1.0.0",
          sessionNumber: 0,
          data,
        });
        await blinkIdCore.sendPinglets();
      } catch (reportError) {
        console.warn("Failed to report BlinkID SDK crash pinglet:", reportError);
      }

      void blinkIdCore.terminate();
    }

    throw error;
  }
}
