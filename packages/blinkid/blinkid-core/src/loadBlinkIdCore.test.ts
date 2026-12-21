/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { BlinkIdWorkerInitSettings, ProgressStatusCallback } from "@microblink/blinkid-worker";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { BlinkIdInitSettings } from "./loadBlinkIdCore";

const { createProxyWorkerMock, getUserIdMock, proxyMock, remoteWorker, isLowMemoryDeviceMock } = vi.hoisted(() => {
  const initBlinkId = vi.fn();
  const sendPinglets = vi.fn();
  const terminate = vi.fn();
  const createProxyWorkerMock = vi.fn().mockResolvedValue({
    initBlinkId,
    sendPinglets,
    terminate,
  });
  const getUserIdMock = vi.fn(() => "user-123");
  const proxyMock = vi.fn((callback: ProgressStatusCallback) => callback);
  const isLowMemoryDeviceMock = vi.fn().mockResolvedValue(false);

  return {
    createProxyWorkerMock,
    getUserIdMock,
    proxyMock,
    remoteWorker: {
      initBlinkId,
      sendPinglets,
      terminate,
    },
    isLowMemoryDeviceMock,
  };
});

vi.mock("@microblink/core-common/createProxyWorker", () => ({
  createProxyWorker: createProxyWorkerMock,
}));

vi.mock("@microblink/core-common/getUserId", () => ({
  getUserId: getUserIdMock,
}));

vi.mock("@microblink/core-common/isLowMemoryDevice", () => ({
  isLowMemoryDevice: isLowMemoryDeviceMock,
}));

vi.mock("comlink", () => ({
  proxy: proxyMock,
}));

import { loadBlinkIdCore } from "./loadBlinkIdCore";

describe("loadBlinkIdCore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createProxyWorkerMock.mockResolvedValue(remoteWorker);
    remoteWorker.initBlinkId.mockResolvedValue(undefined);
    isLowMemoryDeviceMock.mockResolvedValue(false);
  });

  it("fills default userId and resourcesLocation", async () => {
    const settings: BlinkIdInitSettings = { licenseKey: "test-key" };
    const expectedLocation = window.location.href;

    const result = await loadBlinkIdCore(settings);

    expect(result).toBe(remoteWorker);
    expect(createProxyWorkerMock).toHaveBeenCalledWith(expectedLocation, "blinkid-worker.js");
    expect(getUserIdMock).toHaveBeenCalledWith("blinkid-userid");
    expect(remoteWorker.initBlinkId).toHaveBeenCalledWith(
      { licenseKey: "test-key", userId: "user-123", resourcesLocation: expectedLocation },
      undefined,
    );
    expect(settings).toEqual({ licenseKey: "test-key" });
  });

  it("accepts frozen settings", async () => {
    const settings = Object.freeze({ licenseKey: "test-key", resourcesLocation: window.location.href });

    await expect(loadBlinkIdCore(settings)).resolves.toBe(remoteWorker);
    expect(remoteWorker.initBlinkId).toHaveBeenCalledWith({ ...settings, userId: "user-123" }, undefined);
  });

  it("leaves no worker running when low-memory detection fails", async () => {
    isLowMemoryDeviceMock.mockRejectedValue(new Error("detection failed"));

    await expect(loadBlinkIdCore({ licenseKey: "test-key" })).rejects.toThrow("detection failed");
    expect(remoteWorker.terminate).toHaveBeenCalledTimes(createProxyWorkerMock.mock.calls.length);
  });

  it("proxies progress callback and passes OTA resource settings to init", async () => {
    const settings: BlinkIdInitSettings = {
      licenseKey: "test-key",
      resourcesLocation: "https://resources.example.com",
      otaResources: {
        checkForUpdates: true,
        otaResourceProviderUrl: "https://ota.example.com",
        resourcesLocation: "https://cdn.example.com/blinkid-ota",
        strict: true,
      },
    };
    const progressCallback = vi.fn();

    await loadBlinkIdCore(settings, progressCallback);

    expect(proxyMock).toHaveBeenCalledWith(progressCallback);
    expect(remoteWorker.initBlinkId).toHaveBeenCalledWith({ ...settings, userId: "user-123" }, progressCallback);
  });

  it("terminates the worker when initialization fails", async () => {
    const initError = new Error("License unlock error");
    remoteWorker.initBlinkId.mockRejectedValue(initError);

    await expect(loadBlinkIdCore({ licenseKey: "test-key" })).rejects.toMatchObject({
      message: "Failed to initialize BlinkID",
      cause: initError,
    });
    expect(remoteWorker.terminate).toHaveBeenCalledOnce();
  });

  describe("modelResourcesLocation", () => {
    const passedLocation = () =>
      (remoteWorker.initBlinkId.mock.calls[0][0] as BlinkIdWorkerInitSettings).modelResourcesLocation;

    it.each([
      ["/", new URL("/", window.location.href).href],
      ["models/", new URL("models/", window.location.href).href],
    ])("resolves the relative %s against the page", async (location, expected) => {
      await loadBlinkIdCore({ licenseKey: "test-key", modelResourcesLocation: location });

      expect(passedLocation()).toBe(expected);
    });

    it("resolves it against the page when the SDK resources are on another origin", async () => {
      await loadBlinkIdCore({
        licenseKey: "test-key",
        resourcesLocation: "https://sdk.example.com/blinkid/",
        modelResourcesLocation: "/",
      });

      expect(passedLocation()).toBe(`${window.location.origin}/`);
    });

    it("passes an absolute location through", async () => {
      await loadBlinkIdCore({ licenseKey: "test-key", modelResourcesLocation: "https://models.example.com/v1" });

      expect(passedLocation()).toBe("https://models.example.com/v1");
    });

    it.each([undefined, "", "  "])("leaves %o for the worker's default", async (location) => {
      await loadBlinkIdCore({ licenseKey: "test-key", modelResourcesLocation: location });

      expect(passedLocation()).toBe(location);
    });
  });

  describe("low-memory enhanced PDF417 default", () => {
    const initScanningSettings = () =>
      (remoteWorker.initBlinkId.mock.calls[0][0] as BlinkIdWorkerInitSettings).scanningSettings;

    it("turns enhanced PDF417 off when it is unset on a low-memory device", async () => {
      isLowMemoryDeviceMock.mockResolvedValue(true);
      const scanningSettings = { barcodeModule: { qrScanningEnabled: false }, vizModule: null };
      const settings: BlinkIdInitSettings = { licenseKey: "test-key", scanningSettings };

      await loadBlinkIdCore(settings);

      expect(initScanningSettings()).toEqual({
        barcodeModule: { qrScanningEnabled: false, enhancedPdf417Enabled: false },
        vizModule: null,
      });
      expect(settings.scanningSettings).toBe(scanningSettings);
      expect(scanningSettings).toEqual({ barcodeModule: { qrScanningEnabled: false }, vizModule: null });
    });

    it.each([false, undefined])("leaves it unset when detection returns %s", async (detected) => {
      isLowMemoryDeviceMock.mockResolvedValue(detected);

      await loadBlinkIdCore({ licenseKey: "test-key" });

      expect(isLowMemoryDeviceMock).toHaveBeenCalledOnce();
      expect(initScanningSettings()).toBeUndefined();
    });

    it.each([true, false])("keeps an explicit %s without detecting the device", async (enhancedPdf417Enabled) => {
      isLowMemoryDeviceMock.mockResolvedValue(true);

      await loadBlinkIdCore({ licenseKey: "test-key", scanningSettings: { barcodeModule: { enhancedPdf417Enabled } } });

      expect(isLowMemoryDeviceMock).not.toHaveBeenCalled();
      expect(initScanningSettings()).toEqual({ barcodeModule: { enhancedPdf417Enabled } });
    });

    it("treats a null value as unset on a low-memory device", async () => {
      isLowMemoryDeviceMock.mockResolvedValue(true);
      const enhancedPdf417Enabled = null as unknown as boolean;

      await loadBlinkIdCore({ licenseKey: "test-key", scanningSettings: { barcodeModule: { enhancedPdf417Enabled } } });

      expect(initScanningSettings()).toEqual({ barcodeModule: { enhancedPdf417Enabled: false } });
    });

    it("leaves a disabled barcode module alone without detecting the device", async () => {
      isLowMemoryDeviceMock.mockResolvedValue(true);

      await loadBlinkIdCore({ licenseKey: "test-key", scanningSettings: { barcodeModule: null } });

      expect(isLowMemoryDeviceMock).not.toHaveBeenCalled();
      expect(initScanningSettings()).toEqual({ barcodeModule: null });
    });
  });
});
