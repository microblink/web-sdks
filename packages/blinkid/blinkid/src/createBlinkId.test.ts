/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { BlinkIdSessionSettingsInput, ScanningMode } from "@microblink/blinkid-core";
import { afterEach, beforeEach, describe, expect, expectTypeOf, type Mock, test, vi } from "vitest";

// ============================================================================
// Hoisted Mocks & State
// ============================================================================

/** Ref to the FakeCameraManager instance created when CameraManager is constructed (set by mock). */
const fakeCameraManagerRef = vi.hoisted(() => ({
  current: null as InstanceType<typeof import("@microblink/test-utils").FakeCameraManager> | null,
}));

const {
  mockCreateSession,
  mockTerminate,
  mockReportPinglet,
  mockSendPinglets,
  mockCreateBlinkIdUxManager,
  mockCreateBlinkIdFeedbackUi,
  mockAddOnResultCallback,
  mockAddOnUiStateChangedCallback,
  mockAddOnErrorCallback,
  mockAddOnFrameProcessCallback,
  mockAddOnProgressCallback,
  mockAddOnDocumentFilteredCallback,
  mockAddDocumentClassFilter,
  mockDismount,
  mockCameraUi,
  mockCreateCameraManagerUi,
} = vi.hoisted(() => {
  const mockTerminate = vi.fn().mockResolvedValue(undefined);
  const mockCreateSession = vi.fn();
  const mockReportPinglet = vi.fn().mockResolvedValue(undefined);
  const mockSendPinglets = vi.fn().mockResolvedValue(undefined);
  const mockAddOnResultCallback = vi.fn();
  const mockAddOnUiStateChangedCallback = vi.fn();
  const mockAddOnErrorCallback = vi.fn();
  const mockAddOnFrameProcessCallback = vi.fn();
  const mockAddOnProgressCallback = vi.fn();
  const mockAddOnDocumentFilteredCallback = vi.fn();
  const mockAddDocumentClassFilter = vi.fn();
  const mockCreateBlinkIdUxManager = vi.fn().mockResolvedValue({
    addOnResultCallback: mockAddOnResultCallback,
    addOnUiStateChangedCallback: mockAddOnUiStateChangedCallback,
    addOnErrorCallback: mockAddOnErrorCallback,
    addOnFrameProcessCallback: mockAddOnFrameProcessCallback,
    addOnProgressCallback: mockAddOnProgressCallback,
    addOnDocumentFilteredCallback: mockAddOnDocumentFilteredCallback,
    addDocumentClassFilter: mockAddDocumentClassFilter,
  });
  const mockCreateBlinkIdFeedbackUi = vi.fn();
  const mockDismount = vi.fn();
  const mockCameraUi = { dismount: mockDismount };
  const mockCreateCameraManagerUi = vi.fn().mockResolvedValue(mockCameraUi);

  return {
    mockTerminate,
    mockCreateSession,
    mockReportPinglet,
    mockSendPinglets,
    mockCreateBlinkIdUxManager,
    mockCreateBlinkIdFeedbackUi,
    mockAddOnResultCallback,
    mockAddOnUiStateChangedCallback,
    mockAddOnErrorCallback,
    mockAddOnFrameProcessCallback,
    mockAddOnProgressCallback,
    mockAddOnDocumentFilteredCallback,
    mockAddDocumentClassFilter,
    mockDismount,
    mockCameraUi,
    mockCreateCameraManagerUi,
  };
});

// ============================================================================
// Module Mocks (use test-utils: FakeCameraManager, createFakeScanningSession)
// ============================================================================

vi.mock("@microblink/blinkid-core", async (importOriginal) => ({
  ...(await importOriginal()),
  loadBlinkIdCore: vi.fn().mockResolvedValue({
    createScanningSession: mockCreateSession,
    terminate: mockTerminate,
    reportPinglet: mockReportPinglet,
    sendPinglets: mockSendPinglets,
  }),
  BlinkIdSessionSettings: class {},
}));

vi.mock("@microblink/blinkid-ux-manager/core", () => ({
  get createBlinkIdUxManager() {
    return mockCreateBlinkIdUxManager;
  },
}));

vi.mock("@microblink/blinkid-ux-manager/ui", () => ({
  get createBlinkIdFeedbackUi() {
    return mockCreateBlinkIdFeedbackUi;
  },
  FeedbackUiOptions: {},
  LocalizationStrings: {},
}));

vi.mock("@microblink/camera-manager/core", async () => {
  const { FakeCameraManager } = await import("@microblink/test-utils");
  return {
    CameraManager: function (this: unknown) {
      const instance = new FakeCameraManager();
      fakeCameraManagerRef.current = instance;
      return instance;
    },
  };
});

vi.mock("@microblink/camera-manager/ui", () => ({
  createCameraManagerUi: mockCreateCameraManagerUi,
}));

import { buildDocumentPhotoSettings, buildDocumentVideoSettings } from "@microblink/blinkid-core";
import { createFakeScanningSession } from "@microblink/test-utils";

import { createBlinkId, SessionSettingsBuilder, type BlinkIdComponentOptions } from "./createBlinkId";

/**
 * Test file role:
 *
 * - Verifies that createBlinkId correctly initializes and wires all SDK components.
 * - Uses FakeCameraManager and createFakeScanningSession from @microblink/test-utils.
 * - Covers option forwarding, playback subscription, destroy lifecycle, and callback delegation.
 * - Does not own BlinkIdUxManager behavior (see blinkid-ux-manager package tests).
 * - Does not own camera-manager behavior (see camera-manager package tests).
 */
describe("createBlinkId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fakeCameraManagerRef.current = null;
    mockCreateSession.mockResolvedValue(createFakeScanningSession());
    mockCreateBlinkIdUxManager.mockResolvedValue({
      addOnResultCallback: mockAddOnResultCallback,
      addOnUiStateChangedCallback: mockAddOnUiStateChangedCallback,
      addOnErrorCallback: mockAddOnErrorCallback,
      addOnFrameProcessCallback: mockAddOnFrameProcessCallback,
      addOnProgressCallback: mockAddOnProgressCallback,
      addOnDocumentFilteredCallback: mockAddOnDocumentFilteredCallback,
      addDocumentClassFilter: mockAddDocumentClassFilter,
    });
    mockCreateCameraManagerUi.mockResolvedValue(mockCameraUi);
  });

  afterEach(() => {
    fakeCameraManagerRef.current = null;
  });

  test("returns a BlinkIdComponent with all required properties", async () => {
    const component = await createBlinkId({ licenseKey: "test-key" });

    expect(component).toHaveProperty("blinkIdCore");
    expect(component).toHaveProperty("cameraManager");
    expect(component).toHaveProperty("blinkIdUxManager");
    expect(component).toHaveProperty("cameraUi", mockCameraUi);
    expect(component).toHaveProperty("destroy");
    expect(component).toHaveProperty("addOnResultCallback");
    expect(component).toHaveProperty("addOnErrorCallback");
    expect(component).toHaveProperty("addOnUiStateChangedCallback");
    expect(component).toHaveProperty("addOnProgressCallback");
    expect(component).toHaveProperty("addDocumentClassFilter");
    expect(component).toHaveProperty("addOnDocumentFilteredCallback");
    expect(typeof component.destroy).toBe("function");
    expect(typeof component.addOnResultCallback).toBe("function");
    expect(typeof component.addOnErrorCallback).toBe("function");
    expect(typeof component.addOnProgressCallback).toBe("function");
    expect(typeof component.addDocumentClassFilter).toBe("function");
    expect(typeof component.addOnDocumentFilteredCallback).toBe("function");
  });

  test("calls loadBlinkIdCore with init options (licenseKey and optional fields)", async () => {
    const { loadBlinkIdCore } = await import("@microblink/blinkid-core");

    await createBlinkId({
      licenseKey: "my-license",
      microblinkProxyUrl: "https://proxy.example.com",
      initialMemory: 32,
      otaResources: {
        checkForUpdates: true,
        otaResourceProviderUrl: "https://ota.example.com",
        resourcesLocation: "https://cdn.example.com/blinkid-ota",
        strict: true,
      },
      resourceDownloadTimeoutMs: 90_000,
      resourcesLocation: "https://resources.example.com",
      wasmVariant: "simd",
    });

    expect(loadBlinkIdCore).toHaveBeenCalledTimes(1);
    expect(loadBlinkIdCore).toHaveBeenCalledWith({
      licenseKey: "my-license",
      microblinkProxyUrl: "https://proxy.example.com",
      initialMemory: 32,
      otaResources: {
        checkForUpdates: true,
        otaResourceProviderUrl: "https://ota.example.com",
        resourcesLocation: "https://cdn.example.com/blinkid-ota",
        strict: true,
      },
      resourceDownloadTimeoutMs: 90_000,
      resourcesLocation: "https://resources.example.com",
      wasmVariant: "simd",
    });
  });

  test("forwards modelResourcesLocation to loadBlinkIdCore", async () => {
    const { loadBlinkIdCore } = await import("@microblink/blinkid-core");

    await createBlinkId({ licenseKey: "my-license", modelResourcesLocation: "https://models.test/v1" });

    expect(loadBlinkIdCore).toHaveBeenCalledWith(
      expect.objectContaining({ modelResourcesLocation: "https://models.test/v1" }),
    );
  });

  test("createBlinkId forwards scanningSettings to loadBlinkIdCore, not the session", async () => {
    const { loadBlinkIdCore } = await import("@microblink/blinkid-core");
    const scanningSettings = {
      blur: { detectionThreshold: 0.5 },
    } as unknown as BlinkIdSessionSettingsInput["scanningSettings"];

    await createBlinkId({
      licenseKey: "test-key",
      scanningMode: "single-side" as ScanningMode,
      scanningSettings,
    });

    expect(loadBlinkIdCore).toHaveBeenCalledWith(expect.objectContaining({ scanningSettings }));
    expect(mockCreateSession).toHaveBeenCalledTimes(1);
    expect(mockCreateSession.mock.calls[0][0]).toStrictEqual({ scanningMode: "single-side" });
  });

  test("a preset's scanning settings reach loadBlinkIdCore and the rest goes to the session", async () => {
    const { loadBlinkIdCore } = await import("@microblink/blinkid-core");
    const presetScanningSettingsBuilder = vi.fn((builder: SessionSettingsBuilder) =>
      builder.buildDocumentVideoSettings({ quality: "high-accuracy" }),
    );

    await createBlinkId({ licenseKey: "test-key", presetScanningSettingsBuilder });

    const preset = buildDocumentVideoSettings({ quality: "high-accuracy" });
    expect(loadBlinkIdCore).toHaveBeenCalledWith(
      expect.objectContaining({ scanningSettings: preset.scanningSettings }),
    );
    expect(presetScanningSettingsBuilder.mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(loadBlinkIdCore).mock.invocationCallOrder[0]!,
    );
    expect(mockCreateSession.mock.calls[0][0]).toStrictEqual({ inputImageSource: "video", scanningMode: "automatic" });
  });

  test("the builder returns the settings directly, and an async callback still works", async () => {
    const { loadBlinkIdCore } = await import("@microblink/blinkid-core");

    expect(new SessionSettingsBuilder().buildStandaloneBarcodeSettings()).not.toBeInstanceOf(Promise);

    await createBlinkId({
      licenseKey: "test-key",
      presetScanningSettingsBuilder: (builder) => Promise.resolve(builder.buildDocumentPhotoSettings()),
    });

    expect(loadBlinkIdCore).toHaveBeenCalledWith(
      expect.objectContaining({ scanningSettings: buildDocumentPhotoSettings().scanningSettings }),
    );
  });

  test("only settings mode accepts scanningSettings, because a preset brings its own", () => {
    expectTypeOf<BlinkIdComponentOptions<"settings">>().toHaveProperty("scanningSettings");
    expectTypeOf<BlinkIdComponentOptions<"preset">>().not.toHaveProperty("scanningSettings");
  });

  test("the standalone barcode preset enables no capture modules", async () => {
    const { loadBlinkIdCore } = await import("@microblink/blinkid-core");

    await createBlinkId({
      licenseKey: "test-key",
      presetScanningSettingsBuilder: (builder) => builder.buildStandaloneBarcodeSettings(),
    });

    expect(vi.mocked(loadBlinkIdCore).mock.calls[0]![0].scanningSettings).toMatchObject({
      documentCaptureModule: null,
      vizModule: null,
      mrzModule: null,
      barcodeModule: { presenceMandatory: true },
    });
    expect(mockCreateSession.mock.calls[0][0]).toStrictEqual({ inputImageSource: "video", scanningMode: "single" });
  });

  test("forwards redactionSettingsResolver to createScanningSession options", async () => {
    const redactionSettingsResolver = vi.fn();

    await createBlinkId({
      licenseKey: "test-key",
      redactionSettingsResolver,
    });

    expect(mockCreateSession).toHaveBeenCalledTimes(1);
    expect(mockCreateSession).toHaveBeenCalledWith({ scanningMode: undefined }, { redactionSettingsResolver });
  });

  test("resolves with minimal options (licenseKey only)", async () => {
    const component = await createBlinkId({ licenseKey: "test-key" });

    expect(component).toBeDefined();
    expect(component.blinkIdCore).toBeDefined();
    expect(mockCreateSession).toHaveBeenCalledWith({ scanningMode: undefined });
  });

  test("calls createBlinkIdUxManager with cameraManager and scanningSession", async () => {
    await createBlinkId({ licenseKey: "test-key" });

    expect(mockCreateBlinkIdUxManager).toHaveBeenCalledTimes(1);
    const [cameraManagerArg, sessionArg] = mockCreateBlinkIdUxManager.mock.calls[0];
    expect(cameraManagerArg).toBe(fakeCameraManagerRef.current);
    expect(sessionArg).toBeDefined();
    expect(sessionArg).toHaveProperty("process");
    expect(mockCreateBlinkIdUxManager).toHaveBeenCalledWith(fakeCameraManagerRef.current, sessionArg, undefined);
  });

  test("passes uxManagerOptions to createBlinkIdUxManager", async () => {
    const uxManagerOptions = {
      timeoutConfiguration: {
        inactivityTimeoutMs: 15_000,
        scanStepTimeoutMs: 90_000,
        partiallySupportedBarcodeResolveTimeoutMs: 8_000,
      },
    } satisfies NonNullable<BlinkIdComponentOptions["uxManagerOptions"]>;

    await createBlinkId({
      licenseKey: "test-key",
      uxManagerOptions,
    });

    expect(mockCreateBlinkIdUxManager).toHaveBeenCalledTimes(1);
    expect(mockCreateBlinkIdUxManager.mock.calls[0]?.[2]).toEqual(uxManagerOptions);
  });

  test("calls createCameraManagerUi with cameraManager, targetNode, and cameraManagerUiOptions", async () => {
    await createBlinkId({
      licenseKey: "test-key",
      targetNode: undefined,
    });

    expect(mockCreateCameraManagerUi).toHaveBeenCalledTimes(1);
    expect(mockCreateCameraManagerUi).toHaveBeenCalledWith(fakeCameraManagerRef.current, undefined, undefined);
  });

  test("passes custom targetNode and cameraManagerUiOptions to createCameraManagerUi", async () => {
    const targetNode = {} as HTMLElement;
    const cameraManagerUiOptions = {
      someOption: true,
    } as BlinkIdComponentOptions["cameraManagerUiOptions"];

    await createBlinkId({
      licenseKey: "test-key",
      targetNode,
      cameraManagerUiOptions,
    });

    expect(mockCreateCameraManagerUi).toHaveBeenCalledWith(
      fakeCameraManagerRef.current,
      targetNode,
      cameraManagerUiOptions,
    );
  });

  test("subscribes to playbackState and calls createBlinkIdFeedbackUi when playback is triggered", async () => {
    await createBlinkId({
      licenseKey: "test-key",
      feedbackUiOptions: { showOnboardingGuide: true },
    });

    expect(fakeCameraManagerRef.current).not.toBeNull();
    expect(fakeCameraManagerRef.current!.subscribe).toHaveBeenCalledTimes(1);

    fakeCameraManagerRef.current!.emitPlaybackState("playback");

    expect(mockCreateBlinkIdFeedbackUi).toHaveBeenCalledTimes(1);
    expect(mockCreateBlinkIdFeedbackUi).toHaveBeenCalledWith(await mockCreateBlinkIdUxManager(), mockCameraUi, {
      showOnboardingGuide: true,
    });
  });

  test("passes empty object to createBlinkIdFeedbackUi when feedbackUiOptions is undefined", async () => {
    await createBlinkId({ licenseKey: "test-key" });

    fakeCameraManagerRef.current!.emitPlaybackState("playback");

    expect(mockCreateBlinkIdFeedbackUi).toHaveBeenCalledWith(expect.any(Object), mockCameraUi, {});
  });

  test("calls startFrameCapture when feedbackUiOptions.showOnboardingGuide is false and playback fires", async () => {
    await createBlinkId({
      licenseKey: "test-key",
      feedbackUiOptions: { showOnboardingGuide: false },
    });

    expect(fakeCameraManagerRef.current!.startFrameCapture).not.toHaveBeenCalled();

    fakeCameraManagerRef.current!.emitPlaybackState("playback");

    expect(fakeCameraManagerRef.current!.startFrameCapture).toHaveBeenCalledTimes(1);
  });

  test("does not call startFrameCapture when showOnboardingGuide is true or omitted", async () => {
    await createBlinkId({
      licenseKey: "test-key",
      feedbackUiOptions: { showOnboardingGuide: true },
    });

    fakeCameraManagerRef.current!.emitPlaybackState("playback");

    expect(fakeCameraManagerRef.current!.startFrameCapture).not.toHaveBeenCalled();
  });

  test("calls startCameraStream after setup", async () => {
    await createBlinkId({ licenseKey: "test-key" });

    expect(fakeCameraManagerRef.current!.startCameraStream).toHaveBeenCalledTimes(1);
  });

  test("best-effort reports crashes through the core before a session exists", async () => {
    mockCreateSession.mockRejectedValueOnce(new Error("session failed"));

    await expect(createBlinkId({ licenseKey: "test-key" })).rejects.toThrow("session failed");

    expect(mockReportPinglet).toHaveBeenCalledWith(
      expect.objectContaining({
        schemaName: "ping.error",
        sessionNumber: 0,
        data: expect.objectContaining({
          errorType: "Crash",
          errorMessage: "sdk.createBlinkId: session failed",
        }),
      }),
    );
    expect(mockSendPinglets).toHaveBeenCalledTimes(1);
    expect(mockTerminate).toHaveBeenCalledTimes(1);
    expect(mockTerminate.mock.invocationCallOrder[0]).toBeGreaterThan(mockSendPinglets.mock.invocationCallOrder[0]!);
  });

  test("best-effort reports crashes through the core after session creation", async () => {
    const scanningSession = createFakeScanningSession();
    mockCreateSession.mockResolvedValueOnce(scanningSession);
    mockCreateBlinkIdUxManager.mockRejectedValueOnce(new Error("ux failed"));

    await expect(createBlinkId({ licenseKey: "test-key" })).rejects.toThrow("ux failed");

    expect(mockReportPinglet).toHaveBeenCalledWith(
      expect.objectContaining({
        schemaName: "ping.error",
        sessionNumber: 0,
        data: expect.objectContaining({
          errorType: "Crash",
          errorMessage: "sdk.createBlinkId: ux failed",
        }),
      }),
    );
    const firstPinglet = mockReportPinglet.mock.calls[0]?.[0] as { sessionNumber?: number } | undefined;

    expect(firstPinglet?.sessionNumber).toBe(0);
    expect(mockSendPinglets).toHaveBeenCalledTimes(1);
    expect(scanningSession.ping).not.toHaveBeenCalled();
    expect(scanningSession.sendPinglets).not.toHaveBeenCalled();
    expect(fakeCameraManagerRef.current!.reset).toHaveBeenCalledTimes(1);
    expect(mockTerminate).toHaveBeenCalledTimes(1);
  });

  test("releases the camera UI and the core when the camera stream fails to start", async () => {
    const cameraError = new Error("camera failed");
    mockCreateCameraManagerUi.mockImplementationOnce((cameraManager: { startCameraStream: Mock }) => {
      cameraManager.startCameraStream.mockRejectedValueOnce(cameraError);
      return Promise.resolve(mockCameraUi);
    });

    await expect(createBlinkId({ licenseKey: "test-key" })).rejects.toBe(cameraError);

    expect(mockDismount).toHaveBeenCalledTimes(1);
    expect(mockTerminate).toHaveBeenCalledTimes(1);
  });

  test("creates feedback UI only once even if playbackState fires multiple times", async () => {
    await createBlinkId({ licenseKey: "test-key" });

    fakeCameraManagerRef.current!.emitPlaybackState("playback");
    fakeCameraManagerRef.current!.emitPlaybackState("playback");

    expect(mockCreateBlinkIdFeedbackUi).toHaveBeenCalledTimes(1);
  });

  test("destroy() calls cameraUi.dismount() and blinkIdCore.terminate()", async () => {
    const component = await createBlinkId({ licenseKey: "test-key" });

    await component.destroy();

    expect(mockDismount).toHaveBeenCalledTimes(1);
    expect(mockTerminate).toHaveBeenCalledTimes(1);
  });

  test("destroy() does not throw when terminate() rejects", async () => {
    mockTerminate.mockRejectedValueOnce(new Error("terminate failed"));
    const consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const component = await createBlinkId({ licenseKey: "test-key" });

    await expect(component.destroy()).resolves.toBeUndefined();
    expect(consoleWarnSpy).toHaveBeenCalled();
    consoleWarnSpy.mockRestore();
  });

  test("BlinkIdComponent callback helpers invoke UX manager methods", async () => {
    const component = await createBlinkId({ licenseKey: "test-key" });
    const resultCb = vi.fn();
    const errorCb = vi.fn();
    const frameProcessCb = vi.fn();
    const uiStateCb = vi.fn();
    const progressCb = vi.fn();
    const filterCb = vi.fn();
    const filteredCb = vi.fn();

    component.addOnResultCallback(resultCb);
    component.addOnErrorCallback(errorCb);
    component.addOnUiStateChangedCallback(uiStateCb);
    component.addOnFrameProcessCallback(frameProcessCb);
    component.addOnProgressCallback(progressCb);
    component.addDocumentClassFilter(filterCb);
    component.addOnDocumentFilteredCallback(filteredCb);

    expect(mockAddOnResultCallback).toHaveBeenCalledWith(resultCb);
    expect(mockAddOnErrorCallback).toHaveBeenCalledWith(errorCb);
    expect(mockAddOnUiStateChangedCallback).toHaveBeenCalledWith(uiStateCb);
    expect(mockAddOnFrameProcessCallback).toHaveBeenCalledWith(frameProcessCb);
    expect(mockAddOnProgressCallback).toHaveBeenCalledWith(progressCb);
    expect(mockAddDocumentClassFilter).toHaveBeenCalledWith(filterCb);
    expect(mockAddOnDocumentFilteredCallback).toHaveBeenCalledWith(filteredCb);
  });
});
