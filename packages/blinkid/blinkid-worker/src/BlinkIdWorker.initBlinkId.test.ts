/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type {
  BlinkIdProcessResult,
  BlinkIdScanningSession,
  BlinkIdSessionSettings,
  DocumentClassInfo,
  RedactionSettings,
} from "@microblink/blinkid-wasm";
import { BlinkIdWasmModule } from "@microblink/blinkid-wasm";
import { BLINK_ID_RECOGNIZER_VERSION } from "@microblink/blinkid-wasm/BlinkIdRecognizerVersion";
import modelPackIndex from "@microblink/blinkid-wasm/model-packs.json";
import { blinkIdModuleNames, type BlinkIdModuleSelection } from "@microblink/blinkid-wasm/module-sets";
import { createFakeImageData } from "@microblink/test-utils/mocks/imageData";
import { createLicenseUnlockResult } from "@microblink/test-utils/mocks/licensing";
import { createScanningSessionMock } from "@microblink/test-utils/mocks/scanningSession";
import {
  createWasmModuleMock,
  getLastModuleOverrides,
  resetLastModuleOverrides,
  setWasmModuleMock,
} from "@microblink/test-utils/mocks/wasmModuleFactory";
import type { DownloadProgress, DownloadResourceBufferOptions } from "@microblink/worker-common/downloadResourceBuffer";
import { LicenseError, ServerPermissionError } from "@microblink/worker-common/errors";
import * as Comlink from "comlink";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";

import { type RedactionSettingsResolver } from "./BlinkIdWorker";
import type { DownloadBlinkIdModelPackParams } from "./modelResources";
import type { BlinkIdOtaResource, WriteBlinkIdOtaResourcesParamsLazy } from "./otaResources";

const getCrossOriginWorkerURLMock = vi.fn();
const downloadAndCompileWasmMock = vi.fn();
const createWasmInstantiatorMock = vi.fn();
const detectWasmFeaturesMock = vi.fn();
const validateLicenseProxyPermissionsMock = vi.fn();
const sanitizeProxyUrlsMock = vi.fn();
const obtainNewServerPermissionMock = vi.fn();
const resolveBlinkIdOtaResourcesMock = vi.fn();
const resolveBlinkIdOtaResourcesFromLocationMock = vi.fn();
const selectBlinkIdOtaResourcesMock = vi.fn();
const writeBlinkIdOtaResourcesToMemfsLazyMock = vi.fn();
const otaResourcesWriterMock = vi.fn();
const resolveBlinkIdModelResourcesLocationMock = vi.fn();
const downloadBlinkIdModelPackLazyMock = vi.fn();
const modelsWriterMock = vi.fn();
let workerEventListeners = new Map<string, EventListener[]>();

/** Deterministic values for stubbed globals and mock return shapes. */
const hostName = "example.com" as const;
const userId = "test-user" as const;
const wasmVariant = "simd-threads" as const;
const otaResourcesPath = "/microblink/blinkid-ota" as const;
const defaultOtaProviderUrl = "https://blinkid-ota.microblink.com";
const defaultResourceDownloadTimeoutMs = 60_000;
const compiledWasm = {} as WebAssembly.Module;
const wasmInstantiator = vi.fn();
const modelsPath = "/microblink/blinkid" as const;
/** The model pack download params; these tests use the real pack index from the build. */
const modelPackParams = () => downloadBlinkIdModelPackLazyMock.mock.calls[0][0] as DownloadBlinkIdModelPackParams;
const defaultModules: BlinkIdModuleSelection = {
  documentCapture: true,
  faceImage: false,
  signatureImage: false,
  barcode: true,
  enhancedPdf417: true,
  viz: true,
};
/** The configuration of the default modules with `changes` applied. */
const configurationOf = (changes: Partial<BlinkIdModuleSelection>) => {
  const modules = blinkIdModuleNames({ ...defaultModules, ...changes }).join();
  return modelPackIndex.configurations.find((configuration) => configuration.modules.join() === modules)!;
};
/** The pack of the default modules with `changes` applied. */
const packOf = (changes: Partial<BlinkIdModuleSelection>) =>
  modelPackIndex.packs.find(({ filename }) => filename === configurationOf(changes).pack)!;
const defaultPack = packOf({});
const resolvedModelResourcesLocation = "https://example.com/resources/models";

/** A promise that never settles, to hold one download open. */
const pending = <T>() => new Promise<T>(() => undefined);
/** Lets every queued microtask and the next macrotask run. */
const flushPromises = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

vi.mock("comlink", () => {
  const finalizer = Symbol("finalizer");
  return {
    expose: vi.fn(),
    finalizer,
    proxy: <T>(value: T) => value,
    transfer: <T>(value: T) => value,
    ProxyMarked: class {},
  };
});

vi.mock("@microblink/worker-common/getCrossOriginWorkerURL", () => ({
  getCrossOriginWorkerURL: getCrossOriginWorkerURLMock,
}));

vi.mock("@microblink/worker-common/compileWasm", () => ({
  createWasmInstantiator: createWasmInstantiatorMock,
  downloadAndCompileWasm: downloadAndCompileWasmMock,
}));

vi.mock("@microblink/worker-common/wasm-feature-detect", () => ({
  detectWasmFeatures: detectWasmFeaturesMock,
}));

vi.mock("@microblink/worker-common/proxy-url-validator", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@microblink/worker-common/proxy-url-validator")>();
  return {
    ...actual,
    validateLicenseProxyPermissions: validateLicenseProxyPermissionsMock,
    sanitizeProxyUrls: sanitizeProxyUrlsMock,
  };
});

vi.mock("@microblink/worker-common/licencing", () => ({
  obtainNewServerPermission: obtainNewServerPermissionMock,
}));

vi.mock("./otaResources", () => ({
  BLINK_ID_OTA_RESOURCES_DIRECTORY: "ota-resources",
  BLINK_ID_OTA_RESOURCES_PATH: otaResourcesPath,
  resolveBlinkIdOtaResources: resolveBlinkIdOtaResourcesMock,
  resolveBlinkIdOtaResourcesFromLocation: resolveBlinkIdOtaResourcesFromLocationMock,
  selectBlinkIdOtaResources: selectBlinkIdOtaResourcesMock,
  writeBlinkIdOtaResourcesToMemfsLazy: writeBlinkIdOtaResourcesToMemfsLazyMock,
}));

vi.mock("./modelResources", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./modelResources")>()),
  resolveBlinkIdModelResourcesLocation: resolveBlinkIdModelResourcesLocationMock,
  downloadBlinkIdModelPackLazy: downloadBlinkIdModelPackLazyMock,
}));

const stubSelf = () => {
  // Deterministic hostname/userAgent so ping payload and runtime context are stable.
  vi.stubGlobal("self", {
    setTimeout: vi.fn(),
    close: vi.fn(),
    location: { hostname: hostName },
    navigator: { userAgent: "Chrome" },
    addEventListener: vi.fn((type: string, listener: EventListenerOrEventListenerObject) => {
      const listeners = workerEventListeners.get(type) ?? [];
      listeners.push(listener as EventListener);
      workerEventListeners.set(type, listeners);
    }),
    removeEventListener: vi.fn((type: string, listener: EventListenerOrEventListenerObject) => {
      const listeners = workerEventListeners.get(type) ?? [];
      workerEventListeners.set(
        type,
        listeners.filter((entry) => entry !== listener),
      );
    }),
  });
};

stubSelf();
const { BlinkIdWorker } = await import("./BlinkIdWorker");

const getLatestWorkerListener = (type: string) => {
  const listeners = workerEventListeners.get(type);

  if (!listeners || listeners.length === 0) {
    return undefined;
  }

  return listeners[listeners.length - 1];
};

const getLastQueuedPinglet = (queuePingletMock: ReturnType<typeof vi.fn>) => {
  const serializedPinglet = queuePingletMock.mock.calls[queuePingletMock.mock.calls.length - 1]?.[0] as string;

  return JSON.parse(serializedPinglet) as Record<string, unknown>;
};

const getLastQueuedPingletSessionNumber = (queuePingletMock: ReturnType<typeof vi.fn>): unknown =>
  queuePingletMock.mock.calls[queuePingletMock.mock.calls.length - 1]?.[3];

describe("BlinkIdWorker initBlinkId ping flush and proxy ordering", () => {
  const baseInitSettings = {
    licenseKey: "test-license",
    userId,
    resourcesLocation: "https://example.com/",
  };

  beforeEach(() => {
    getCrossOriginWorkerURLMock.mockReset();
    downloadAndCompileWasmMock.mockReset();
    createWasmInstantiatorMock.mockReset();
    detectWasmFeaturesMock.mockReset();
    validateLicenseProxyPermissionsMock.mockReset();
    sanitizeProxyUrlsMock.mockReset();
    obtainNewServerPermissionMock.mockReset();
    resolveBlinkIdOtaResourcesMock.mockReset();
    resolveBlinkIdOtaResourcesFromLocationMock.mockReset();
    selectBlinkIdOtaResourcesMock.mockReset();
    writeBlinkIdOtaResourcesToMemfsLazyMock.mockReset();
    otaResourcesWriterMock.mockReset();
    resolveBlinkIdModelResourcesLocationMock.mockReset();
    downloadBlinkIdModelPackLazyMock.mockReset();
    modelsWriterMock.mockReset();

    workerEventListeners = new Map();

    stubSelf();

    // Worker loads wasm from this URL; mock factory serves the seeded module.
    const factoryUrl = new URL("../../../shared/test-utils/src/mocks/wasmModuleFactory.ts", import.meta.url).href;
    getCrossOriginWorkerURLMock.mockResolvedValue(factoryUrl);
    detectWasmFeaturesMock.mockResolvedValue(wasmVariant);
    downloadAndCompileWasmMock.mockResolvedValue(compiledWasm);
    createWasmInstantiatorMock.mockReturnValue(wasmInstantiator);
    const providerResources = [
      {
        filename: "template-database.zzip",
        version: "1.0.1",
        url: "provider-template-url",
      },
    ];
    resolveBlinkIdOtaResourcesMock.mockResolvedValue(providerResources);
    const hostedResources = [
      {
        filename: "template-database.zzip",
        version: "1.0.0",
        url: "https://example.com/resources/ota-resources/template-database_1.0.zzip",
      },
    ];
    resolveBlinkIdOtaResourcesFromLocationMock.mockResolvedValue(hostedResources);
    selectBlinkIdOtaResourcesMock.mockImplementation(
      (_hosted: BlinkIdOtaResource[], provider: BlinkIdOtaResource[]) => provider,
    );
    otaResourcesWriterMock.mockReturnValue(otaResourcesPath);
    resolveBlinkIdModelResourcesLocationMock.mockReturnValue(resolvedModelResourcesLocation);
    modelsWriterMock.mockReturnValue(modelsPath);
    downloadBlinkIdModelPackLazyMock.mockResolvedValue(modelsWriterMock);
    writeBlinkIdOtaResourcesToMemfsLazyMock.mockResolvedValue(otaResourcesWriterMock);
    sanitizeProxyUrlsMock.mockReturnValue({
      ping: "https://proxy.example.com/ping",
      baltazar: "https://proxy.example.com/api/v2/status/check",
    });
  });

  afterEach(() => {
    setWasmModuleMock(null);
    resetLastModuleOverrides();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("hands the stream-compiled wasm module to Emscripten", async () => {
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    expect(downloadAndCompileWasmMock).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://example.com/resources/simd-threads/BlinkIdModule.wasm",
        fileType: "wasm",
        timeoutMs: defaultResourceDownloadTimeoutMs,
        resourceDescription: "BlinkID Wasm resource",
      }),
      expect.any(Function),
    );
    expect(createWasmInstantiatorMock).toHaveBeenCalledWith(compiledWasm);

    const moduleOverrides = getLastModuleOverrides();
    expect(moduleOverrides?.wasmBinary).toBeUndefined();
    expect(moduleOverrides?.instantiateWasm).toBe(wasmInstantiator);
  });

  it("fails initialization when the wasm binary cannot be downloaded", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);
    downloadAndCompileWasmMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const worker = new BlinkIdWorker();
    await expect(worker.initBlinkId(baseInitSettings)).rejects.toThrow("Failed to fetch");

    expect(getLastModuleOverrides()).toBeUndefined();
    expect(spies.initializeWithLicenseKey).not.toHaveBeenCalled();
  });

  it("does not request the data package", async () => {
    const fetchMock = vi.fn(() => Promise.reject(new Error("unexpected fetch")));
    vi.stubGlobal("fetch", fetchMock);
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const requests = JSON.stringify([
      fetchMock.mock.calls,
      getCrossOriginWorkerURLMock.mock.calls,
      downloadAndCompileWasmMock.mock.calls,
      resolveBlinkIdOtaResourcesFromLocationMock.mock.calls,
      resolveBlinkIdOtaResourcesMock.mock.calls,
      downloadBlinkIdModelPackLazyMock.mock.calls,
    ]);
    expect(requests).not.toMatch(/BlinkIdModule\.data/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("starts every download before any of them resolves", async () => {
    downloadAndCompileWasmMock.mockReturnValue(pending());
    downloadBlinkIdModelPackLazyMock.mockReturnValue(pending());
    resolveBlinkIdOtaResourcesFromLocationMock.mockReturnValue(pending());

    const worker = new BlinkIdWorker();
    void worker.initBlinkId(baseInitSettings);
    await Promise.resolve();

    expect(downloadBlinkIdModelPackLazyMock).toHaveBeenCalledOnce();
    expect(downloadAndCompileWasmMock).toHaveBeenCalledOnce();
    expect(resolveBlinkIdOtaResourcesFromLocationMock).toHaveBeenCalledOnce();
  });

  it("requests the OTA provider manifest alongside the hosted one", async () => {
    resolveBlinkIdOtaResourcesFromLocationMock.mockReturnValue(pending());
    downloadAndCompileWasmMock.mockReturnValue(pending());

    const worker = new BlinkIdWorker();
    void worker.initBlinkId({ ...baseInitSettings, otaResources: { checkForUpdates: true } });
    await Promise.resolve();

    expect(resolveBlinkIdOtaResourcesMock).toHaveBeenCalledWith({
      resourceProviderUrl: defaultOtaProviderUrl,
      genericVersion: BLINK_ID_RECOGNIZER_VERSION,
      timeoutMs: defaultResourceDownloadTimeoutMs,
    });
  });

  it("rejects init when the OTA manifest fails while models are still downloading", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);
    downloadBlinkIdModelPackLazyMock.mockReturnValue(pending());
    resolveBlinkIdOtaResourcesFromLocationMock.mockRejectedValue(new Error("manifest-missing"));

    const worker = new BlinkIdWorker();
    await expect(worker.initBlinkId(baseInitSettings)).rejects.toThrow("manifest-missing");

    expect(modelsWriterMock).not.toHaveBeenCalled();
    expect(spies.initializeWithLicenseKey).not.toHaveBeenCalled();
  });

  it("does not wait for the OTA manifest before downloading the wasm", async () => {
    resolveBlinkIdOtaResourcesFromLocationMock.mockReturnValue(pending());
    downloadAndCompileWasmMock.mockReturnValue(pending());

    const worker = new BlinkIdWorker();
    void worker.initBlinkId(baseInitSettings);
    await flushPromises();

    expect(downloadAndCompileWasmMock).toHaveBeenCalledOnce();
  });

  it("starts model downloads before wasm feature detection finishes", async () => {
    detectWasmFeaturesMock.mockReturnValue(pending());

    const worker = new BlinkIdWorker();
    void worker.initBlinkId(baseInitSettings);
    await flushPromises();

    expect(downloadBlinkIdModelPackLazyMock).toHaveBeenCalledOnce();
    expect(downloadAndCompileWasmMock).not.toHaveBeenCalled();
  });

  it("starts the wasm download before the Emscripten JS is loaded", async () => {
    getCrossOriginWorkerURLMock.mockReturnValue(pending());

    const worker = new BlinkIdWorker();
    void worker.initBlinkId(baseInitSettings);
    await flushPromises();

    expect(getCrossOriginWorkerURLMock).toHaveBeenCalledOnce();
    expect(downloadAndCompileWasmMock).toHaveBeenCalledOnce();
  });

  it("default settings download the capture-pdf417-viz pack", async () => {
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const { pack, fileHashes } = modelPackParams();
    expect(pack?.filename).toBe(defaultPack.filename);
    expect(pack?.files).toHaveLength(19);
    expect(fileHashes).toBe(modelPackIndex.sha256);
  });

  it("downloads the pack of the modules enabled in scanningSettings", async () => {
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({ ...baseInitSettings, scanningSettings: { vizModule: null } });

    expect(modelPackParams().pack?.filename).toBe(packOf({ viz: false }).filename);
    expect(downloadBlinkIdModelPackLazyMock).toHaveBeenCalledWith(
      expect.objectContaining({ modelResourcesLocation: resolvedModelResourcesLocation }),
    );
  });

  it("enhanced PDF417 off leaves out its files and reports the plain Wasm variant", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      scanningSettings: { barcodeModule: { enhancedPdf417Enabled: false } },
    });

    expect(modelPackParams().pack?.filename).toBe(packOf({ enhancedPdf417: false }).filename);
    expect(spies.initializeSdk).toHaveBeenCalledWith(userId, { barcodeModule: { enhancedPdf417Enabled: false } });
    expect(JSON.parse(spies.queuePinglet.mock.calls[0][0] as string)).toMatchObject({
      platformDetails: wasmVariant,
    });
  });

  it("barcode with enhanced PDF417 off makes no model request but fetches its OTA database", async () => {
    const knowledge = { filename: "knowledge-database.zzip", version: "1.0.0", url: "knowledge-url" };
    const template = { filename: "template-database.zzip", version: "1.0.0", url: "template-url" };
    resolveBlinkIdOtaResourcesFromLocationMock.mockResolvedValue([knowledge, template]);
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      scanningSettings: {
        documentCaptureModule: null,
        vizModule: null,
        mrzModule: null,
        barcodeModule: { enhancedPdf417Enabled: false },
      },
    });

    expect(modelPackParams().pack).toBeUndefined();
    expect(selectBlinkIdOtaResourcesMock).toHaveBeenCalledWith([knowledge], expect.anything());
  });

  it("rejects a selection without a configuration before any fetch", async () => {
    const configurations = modelPackIndex.configurations.splice(0);
    onTestFinished(() => void modelPackIndex.configurations.push(...configurations));

    const worker = new BlinkIdWorker();
    await expect(worker.initBlinkId(baseInitSettings)).rejects.toThrow(
      expect.objectContaining({
        name: "BlinkIdModuleSelectionError",
        message: "No BlinkID model pack for the selected modules: documentCapture, barcode, enhancedPdf417, viz",
      }),
    );

    expect(downloadBlinkIdModelPackLazyMock).not.toHaveBeenCalled();
    expect(downloadAndCompileWasmMock).not.toHaveBeenCalled();
  });

  it("rejects a configuration whose pack is missing before any fetch", async () => {
    const packs = modelPackIndex.packs.splice(0);
    onTestFinished(() => void modelPackIndex.packs.push(...packs));

    const worker = new BlinkIdWorker();
    await expect(worker.initBlinkId(baseInitSettings)).rejects.toThrow(
      expect.objectContaining({
        name: "BlinkIdModuleSelectionError",
        message: `BlinkID model pack ${defaultPack.filename} for the selected modules is missing: documentCapture, barcode, enhancedPdf417, viz`,
      }),
    );

    expect(downloadBlinkIdModelPackLazyMock).not.toHaveBeenCalled();
    expect(downloadAndCompileWasmMock).not.toHaveBeenCalled();
    expect(resolveBlinkIdOtaResourcesFromLocationMock).not.toHaveBeenCalled();
    expect(resolveBlinkIdOtaResourcesMock).not.toHaveBeenCalled();
  });

  it("reports the full build when the barcode module is off", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({ ...baseInitSettings, scanningSettings: { barcodeModule: null } });

    expect(JSON.parse(spies.queuePinglet.mock.calls[0][0] as string)).toMatchObject({
      platformDetails: wasmVariant,
    });
  });

  it("fetches only OTA databases of enabled modules", async () => {
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      scanningSettings: { vizModule: null },
      otaResources: { checkForUpdates: false },
    });

    expect(writeBlinkIdOtaResourcesToMemfsLazyMock).toHaveBeenCalledWith(expect.objectContaining({ resources: [] }));
  });

  it("rejects invalid module selection before any fetch", async () => {
    const worker = new BlinkIdWorker();
    await expect(
      worker.initBlinkId({ ...baseInitSettings, scanningSettings: { documentCaptureModule: null } }),
    ).rejects.toThrow("VIZ needs document capture.");

    expect(downloadBlinkIdModelPackLazyMock).not.toHaveBeenCalled();
    expect(downloadAndCompileWasmMock).not.toHaveBeenCalled();
    expect(resolveBlinkIdOtaResourcesFromLocationMock).not.toHaveBeenCalled();
  });

  it("keeps the previous scanning settings when a new init has an invalid selection", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => createScanningSessionMock<BlinkIdScanningSession>()),
    });
    setWasmModuleMock(module);
    const scanningSettings = { vizModule: null };

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({ ...baseInitSettings, scanningSettings });
    await expect(
      worker.initBlinkId({ ...baseInitSettings, scanningSettings: { documentCaptureModule: null } }),
    ).rejects.toThrow("VIZ needs document capture.");
    worker.createScanningSession();

    expect(spies.createScanningSession).toHaveBeenCalledWith({ scanningSettings }, userId);
  });

  it("keeps the previous user and scanning settings when a new init fails to download its models", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => createScanningSessionMock<BlinkIdScanningSession>()),
    });
    setWasmModuleMock(module);
    const scanningSettings = { vizModule: null };
    const modelError = new Error("model-download-failed");

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({ ...baseInitSettings, userId: "user-a", scanningSettings });
    downloadBlinkIdModelPackLazyMock.mockRejectedValueOnce(modelError);
    await expect(worker.initBlinkId({ ...baseInitSettings, userId: "user-b", scanningSettings: {} })).rejects.toBe(
      modelError,
    );
    worker.createScanningSession();

    expect(spies.createScanningSession).toHaveBeenCalledWith({ scanningSettings }, "user-a");
  });

  it("rejects an init while another one is in progress", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);
    let finishModelsDownload: (writer: typeof modelsWriterMock) => void = () => undefined;
    downloadBlinkIdModelPackLazyMock.mockReturnValueOnce(
      new Promise((resolve) => {
        finishModelsDownload = resolve;
      }),
    );

    const worker = new BlinkIdWorker();
    const firstInit = worker.initBlinkId(baseInitSettings);
    await expect(worker.initBlinkId(baseInitSettings)).rejects.toThrow(
      "BlinkID is already initializing. Wait for the previous initBlinkId call to finish.",
    );
    finishModelsDownload(modelsWriterMock);
    await firstInit;
    await worker.initBlinkId(baseInitSettings);

    expect(spies.initializeSdk).toHaveBeenCalledTimes(2);
  });

  it("calls initializeSdk with the planned settings after license init", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);
    const scanningSettings = { vizModule: null };

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({ ...baseInitSettings, scanningSettings });

    expect(spies.initializeSdk).toHaveBeenCalledExactlyOnceWith(userId, scanningSettings);
    expect(spies.initializeWithLicenseKey.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
  });

  it("fails initBlinkId when initializeSdk returns an error", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      initializeSdk: vi.fn(() => "Model_viz.strop is missing"),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await expect(worker.initBlinkId(baseInitSettings)).rejects.toThrow(
      expect.objectContaining({
        name: "BlinkIdModuleResourcesError",
        message: "Failed to acquire BlinkID module resources: Model_viz.strop is missing",
      }),
    );
    expect(spies.sendPinglets).toHaveBeenCalledOnce();
  });

  it("loads the same wasm when enhanced PDF417 is off", async () => {
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      scanningSettings: { barcodeModule: { enhancedPdf417Enabled: false } },
    });

    expect(downloadAndCompileWasmMock).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://example.com/resources/simd-threads/BlinkIdModule.wasm",
      }),
      expect.any(Function),
    );
  });

  it("writes models before initializing the SDK", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    expect(modelsWriterMock).toHaveBeenCalledWith(module);
    expect(modelsWriterMock.mock.invocationCallOrder[0]).toBeLessThan(
      otaResourcesWriterMock.mock.invocationCallOrder[0],
    );
    expect(modelsWriterMock.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeWithLicenseKey.mock.invocationCallOrder[0],
    );
  });

  it("passes modelResourcesLocation and the resources path", async () => {
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      resourcesLocation: "https://app.test/",
      modelResourcesLocation: "https://models.test/v1",
    });

    expect(resolveBlinkIdModelResourcesLocationMock).toHaveBeenCalledWith(
      "https://models.test/v1",
      "https://app.test/resources/",
    );
  });

  it("fails init without initializing the SDK when a model cannot be downloaded", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);
    const modelError = new Error("model-download-failed");
    downloadBlinkIdModelPackLazyMock.mockRejectedValue(modelError);

    const worker = new BlinkIdWorker();
    await expect(worker.initBlinkId(baseInitSettings)).rejects.toBe(modelError);

    expect(otaResourcesWriterMock).not.toHaveBeenCalled();
    expect(spies.initializeWithLicenseKey).not.toHaveBeenCalled();
    expect(spies.initializeSdk).not.toHaveBeenCalled();
  });

  it("does not flush pinglets after successful server permission flow", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() =>
        createLicenseUnlockResult({
          unlockResult: "requires-server-permission",
        }),
      ),
    });
    obtainNewServerPermissionMock.mockResolvedValue("server-permission");
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    expect(obtainNewServerPermissionMock).toHaveBeenCalledOnce();
    expect(spies.submitServerPermission).toHaveBeenCalledOnce();
    expect(spies.queuePinglet).toHaveBeenCalledOnce();
    expect(spies.sendPinglets).not.toHaveBeenCalled();
    expect(spies.initializeSdk).toHaveBeenCalledOnce();
    // Init pinglet is queued first; license and permission steps must complete before SDK init.
    expect(spies.queuePinglet.mock.invocationCallOrder[0]).toBeLessThan(
      obtainNewServerPermissionMock.mock.invocationCallOrder[0],
    );
    expect(spies.submitServerPermission.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
    expect(obtainNewServerPermissionMock.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
    expect(spies.initializeWithLicenseKey.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
    expect(spies.queuePinglet.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
  });

  it("sets ping proxy URL when ping proxy is allowed without flushing pinglets", async () => {
    const proxyUrl = "https://proxy.example.com";
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() =>
        createLicenseUnlockResult({
          allowPingProxy: true,
          hasPing: true,
        }),
      ),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      microblinkProxyUrl: proxyUrl,
    });

    expect(validateLicenseProxyPermissionsMock).toHaveBeenCalled();
    expect(sanitizeProxyUrlsMock).toHaveBeenCalledWith(proxyUrl);
    expect(spies.setPingProxyUrl).toHaveBeenCalledWith(`${proxyUrl}/ping`);
    expect(spies.initializeSdk).toHaveBeenCalledOnce();
    expect(spies.sendPinglets).not.toHaveBeenCalled();
    // Ping route must be set before SDK init so future pings use the proxy.
    expect(spies.setPingProxyUrl.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
  });

  it("loads OTA resources by default using the default provider URL and bundled recognizer version", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    expect(resolveBlinkIdOtaResourcesMock).toHaveBeenCalledWith({
      resourceProviderUrl: defaultOtaProviderUrl,
      genericVersion: BLINK_ID_RECOGNIZER_VERSION,
      timeoutMs: defaultResourceDownloadTimeoutMs,
    });
    expect(resolveBlinkIdOtaResourcesFromLocationMock).toHaveBeenCalledWith({
      resourcesLocation: "https://example.com/resources/ota-resources",
      timeoutMs: defaultResourceDownloadTimeoutMs,
    });
    expect(writeBlinkIdOtaResourcesToMemfsLazyMock).toHaveBeenCalledWith({
      resources: [
        {
          filename: "template-database.zzip",
          version: "1.0.1",
          url: "provider-template-url",
        },
      ],
      directory: otaResourcesPath,
      fallbackOnError: true,
      timeoutMs: defaultResourceDownloadTimeoutMs,
    });
    expect(otaResourcesWriterMock).toHaveBeenCalledWith(module);
    expect(spies.initializeSdk).toHaveBeenCalledOnce();
  });

  it("applies one configured inactivity timeout to Wasm, model, and OTA requests", async () => {
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);
    const resourceDownloadTimeoutMs = 1234;

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      resourceDownloadTimeoutMs,
    });

    expect(downloadAndCompileWasmMock).toHaveBeenCalledWith(
      expect.objectContaining({ timeoutMs: resourceDownloadTimeoutMs }),
      expect.any(Function),
    );
    expect(downloadBlinkIdModelPackLazyMock).toHaveBeenCalledWith(
      expect.objectContaining({ timeoutMs: resourceDownloadTimeoutMs }),
    );
    expect(resolveBlinkIdOtaResourcesFromLocationMock).toHaveBeenCalledWith(
      expect.objectContaining({ timeoutMs: resourceDownloadTimeoutMs }),
    );
    expect(resolveBlinkIdOtaResourcesMock).toHaveBeenCalledWith(
      expect.objectContaining({ timeoutMs: resourceDownloadTimeoutMs }),
    );
    expect(writeBlinkIdOtaResourcesToMemfsLazyMock).toHaveBeenCalledWith(
      expect.objectContaining({ timeoutMs: resourceDownloadTimeoutMs }),
    );
  });

  it("rejects an invalid resource download timeout before fetching resources", async () => {
    const worker = new BlinkIdWorker();

    await expect(
      worker.initBlinkId({
        ...baseInitSettings,
        resourceDownloadTimeoutMs: 0,
      }),
    ).rejects.toThrow("Invalid BlinkID resource download timeout: 0");

    expect(resolveBlinkIdOtaResourcesFromLocationMock).not.toHaveBeenCalled();
    expect(downloadAndCompileWasmMock).not.toHaveBeenCalled();
    expect(downloadBlinkIdModelPackLazyMock).not.toHaveBeenCalled();
  });

  it("progress counts the pack size", async () => {
    downloadBlinkIdModelPackLazyMock.mockImplementation(({ progressCallback }: DownloadBlinkIdModelPackParams) => {
      progressCallback?.({ loaded: defaultPack.size, contentLength: defaultPack.size, progress: 100, finished: true });
      return Promise.resolve(modelsWriterMock);
    });
    resolveBlinkIdOtaResourcesFromLocationMock.mockResolvedValue([]);
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);
    const progressCallback = vi.fn<(progress: DownloadProgress) => void>();

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({ ...baseInitSettings, otaResources: { checkForUpdates: false } }, progressCallback);

    expect(progressCallback).toHaveBeenLastCalledWith({
      loaded: defaultPack.size,
      contentLength: defaultPack.size,
      progress: 100,
      finished: true,
    });
  });

  it("reports monotonic download progress through OTA persistence", async () => {
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => {
      now += 40;
      return now;
    });

    const packSize = defaultPack.size;
    downloadBlinkIdModelPackLazyMock.mockImplementation(({ progressCallback }: DownloadBlinkIdModelPackParams) => {
      progressCallback?.({ loaded: packSize / 2, contentLength: packSize, progress: 50, finished: false });
      progressCallback?.({ loaded: packSize, contentLength: packSize, progress: 100, finished: true });
      return Promise.resolve(modelsWriterMock);
    });
    downloadAndCompileWasmMock.mockImplementation((options: DownloadResourceBufferOptions) => {
      const contentLength = 100;
      options.progressCallback?.({
        loaded: contentLength,
        contentLength,
        progress: 100,
        finished: true,
      });
      return Promise.resolve(compiledWasm);
    });

    const selectedResources = [
      { filename: "serialized-embedder-database.bin", version: "1.0.0", url: "embedder-url", contentLength: 80 },
      { filename: "template-database.zzip", version: "1.0.0", url: "template-url", contentLength: 240 },
      { filename: "knowledge-database.zzip", version: "1.0.0", url: "knowledge-url", contentLength: 480 },
    ];
    resolveBlinkIdOtaResourcesFromLocationMock.mockResolvedValue(selectedResources);
    selectBlinkIdOtaResourcesMock.mockReturnValue(selectedResources);

    let otaWriteFinished = false;
    writeBlinkIdOtaResourcesToMemfsLazyMock.mockImplementation(
      ({ progressCallback }: WriteBlinkIdOtaResourcesParamsLazy) => {
        const otaLengths = new Map([
          ["serialized-embedder-database.bin", 100],
          ["template-database.zzip", 300],
          ["knowledge-database.zzip", 600],
        ]);

        for (const [filename, contentLength] of otaLengths) {
          progressCallback?.(filename, {
            loaded: 0,
            contentLength,
            progress: 0,
            finished: false,
          });
        }
        for (const [filename, contentLength] of otaLengths) {
          if (filename === "knowledge-database.zzip") {
            progressCallback?.(filename, {
              loaded: contentLength / 2,
              contentLength,
              progress: 50,
              finished: false,
            });
          }
          progressCallback?.(filename, {
            loaded: contentLength,
            contentLength,
            progress: 100,
            finished: false,
          });
        }

        return Promise.resolve(() => {
          otaWriteFinished = true;
          for (const [filename, contentLength] of otaLengths) {
            progressCallback?.(filename, {
              loaded: contentLength,
              contentLength,
              progress: 100,
              finished: true,
            });
          }
          return otaResourcesPath;
        });
      },
    );

    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);
    const progressEvents: DownloadProgress[] = [];
    const progressCallback = vi.fn((progress: DownloadProgress) => {
      if (progress.finished) {
        expect(otaWriteFinished).toBe(true);
      }
      progressEvents.push(progress);
    });

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings, progressCallback);

    expect(progressEvents.length).toBeGreaterThan(3);
    expect(progressEvents.map(({ progress }) => progress)).toEqual(
      [...progressEvents.map(({ progress }) => progress)].sort((left, right) => left - right),
    );
    // Model pack + Wasm 100 + hosted OTA manifest estimate 800, then OTA response lengths 1_000.
    expect(progressEvents.some(({ contentLength }) => contentLength === packSize + 900)).toBe(true);
    expect(progressEvents.some(({ contentLength }) => contentLength === packSize + 1_100)).toBe(true);
    expect(progressEvents.some(({ loaded, contentLength }) => loaded > 0 && loaded < contentLength)).toBe(true);
    expect(progressEvents.filter(({ finished }) => finished)).toEqual([
      {
        loaded: packSize + 1_100,
        contentLength: packSize + 1_100,
        progress: 100,
        finished: true,
      },
    ]);
    expect(progressEvents.at(-2)).toMatchObject({
      progress: 99,
      finished: false,
    });
  });

  it("writes the resources selected from hosted and provider manifests", async () => {
    const selectedResources = [
      {
        filename: "template-database.zzip",
        version: "1.0.2",
        url: "provider-template-url",
        fallbackUrl: "hosted-template-url",
      },
    ];
    selectBlinkIdOtaResourcesMock.mockReturnValue(selectedResources);
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    expect(selectBlinkIdOtaResourcesMock).toHaveBeenCalledWith(
      [
        {
          filename: "template-database.zzip",
          version: "1.0.0",
          url: "https://example.com/resources/ota-resources/template-database_1.0.zzip",
        },
      ],
      [
        {
          filename: "template-database.zzip",
          version: "1.0.1",
          url: "provider-template-url",
        },
      ],
    );
    expect(writeBlinkIdOtaResourcesToMemfsLazyMock).toHaveBeenCalledWith({
      resources: selectedResources,
      directory: otaResourcesPath,
      fallbackOnError: true,
      timeoutMs: defaultResourceDownloadTimeoutMs,
    });
    expect(otaResourcesWriterMock).toHaveBeenCalledWith(module);
    expect(spies.initializeSdk).toHaveBeenCalledOnce();
  });

  it("loads hosted resources without contacting the provider when checkForUpdates is false", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      otaResources: {
        checkForUpdates: false,
      },
    });

    expect(resolveBlinkIdOtaResourcesMock).not.toHaveBeenCalled();
    expect(selectBlinkIdOtaResourcesMock).not.toHaveBeenCalled();
    expect(resolveBlinkIdOtaResourcesFromLocationMock).toHaveBeenCalledWith({
      resourcesLocation: "https://example.com/resources/ota-resources",
      timeoutMs: defaultResourceDownloadTimeoutMs,
    });
    expect(writeBlinkIdOtaResourcesToMemfsLazyMock).toHaveBeenCalledWith({
      resources: [
        {
          filename: "template-database.zzip",
          version: "1.0.0",
          url: "https://example.com/resources/ota-resources/template-database_1.0.zzip",
        },
      ],
      directory: otaResourcesPath,
      fallbackOnError: true,
      timeoutMs: defaultResourceDownloadTimeoutMs,
    });
    expect(otaResourcesWriterMock).toHaveBeenCalledWith(module);
    expect(spies.initializeSdk).toHaveBeenCalledOnce();
  });

  it("uses a custom hosted location and still checks the configured provider", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      otaResources: {
        checkForUpdates: true,
        resourcesLocation: "  https://cdn.example.com/ota  ",
        otaResourceProviderUrl: "https://ota.example.com",
      },
    });

    expect(resolveBlinkIdOtaResourcesFromLocationMock).toHaveBeenCalledWith({
      resourcesLocation: "https://cdn.example.com/ota",
      timeoutMs: defaultResourceDownloadTimeoutMs,
    });
    expect(resolveBlinkIdOtaResourcesMock).toHaveBeenCalledWith({
      resourceProviderUrl: "https://ota.example.com",
      genericVersion: BLINK_ID_RECOGNIZER_VERSION,
      timeoutMs: defaultResourceDownloadTimeoutMs,
    });
    expect(spies.initializeSdk).toHaveBeenCalledOnce();
  });

  it("downloads OTA resources while the wasm module is still loading", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    let releaseWasm: ((module: WebAssembly.Module) => void) | undefined;
    let releaseOta: ((writeToMemfs: typeof otaResourcesWriterMock) => void) | undefined;
    const wasmDownloadStarted = new Promise<void>((started) => {
      downloadAndCompileWasmMock.mockImplementation(() => {
        started();
        return new Promise<WebAssembly.Module>((resolve) => {
          releaseWasm = resolve;
        });
      });
    });
    const otaDownloadStarted = new Promise<void>((started) => {
      writeBlinkIdOtaResourcesToMemfsLazyMock.mockImplementation(() => {
        started();
        return new Promise<typeof otaResourcesWriterMock>((resolve) => {
          releaseOta = resolve;
        });
      });
    });

    const worker = new BlinkIdWorker();
    const initPromise = worker.initBlinkId(baseInitSettings);

    await Promise.all([wasmDownloadStarted, otaDownloadStarted]);
    expect(downloadAndCompileWasmMock).toHaveBeenCalledOnce();
    expect(writeBlinkIdOtaResourcesToMemfsLazyMock).toHaveBeenCalledOnce();
    expect(otaResourcesWriterMock).not.toHaveBeenCalled();
    expect(spies.initializeSdk).not.toHaveBeenCalled();

    releaseOta?.(otaResourcesWriterMock);
    releaseWasm?.(compiledWasm);
    await initPromise;

    expect(otaResourcesWriterMock).toHaveBeenCalledWith(module);
    expect(otaResourcesWriterMock.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
  });

  it("loads OTA resources before initializing the SDK", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      otaResources: {
        checkForUpdates: true,
        otaResourceProviderUrl: "https://ota.example.com",
      },
    });

    expect(resolveBlinkIdOtaResourcesMock).toHaveBeenCalledWith({
      resourceProviderUrl: "https://ota.example.com",
      genericVersion: BLINK_ID_RECOGNIZER_VERSION,
      timeoutMs: defaultResourceDownloadTimeoutMs,
    });
    expect(writeBlinkIdOtaResourcesToMemfsLazyMock).toHaveBeenCalledWith({
      resources: [
        {
          filename: "template-database.zzip",
          version: "1.0.1",
          url: "provider-template-url",
        },
      ],
      directory: otaResourcesPath,
      fallbackOnError: true,
      timeoutMs: defaultResourceDownloadTimeoutMs,
    });
    expect(otaResourcesWriterMock).toHaveBeenCalledWith(module);
    expect(otaResourcesWriterMock.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
  });

  it("trims OTA provider URL before resolving resources", async () => {
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      otaResources: {
        checkForUpdates: true,
        otaResourceProviderUrl: "  https://ota.example.com  ",
      },
    });

    expect(resolveBlinkIdOtaResourcesMock).toHaveBeenCalledWith({
      resourceProviderUrl: "https://ota.example.com",
      genericVersion: BLINK_ID_RECOGNIZER_VERSION,
      timeoutMs: defaultResourceDownloadTimeoutMs,
    });
  });

  it("uses the default OTA provider URL when the override is blank", async () => {
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      otaResources: {
        checkForUpdates: true,
        otaResourceProviderUrl: "   ",
      },
    });

    expect(resolveBlinkIdOtaResourcesMock).toHaveBeenCalledWith({
      resourceProviderUrl: defaultOtaProviderUrl,
      genericVersion: BLINK_ID_RECOGNIZER_VERSION,
      timeoutMs: defaultResourceDownloadTimeoutMs,
    });
  });

  it("createScanningSession passes init scanningSettings to wasm", async () => {
    const session = createScanningSessionMock<BlinkIdScanningSession>();
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);
    const scanningSettings = { vizModule: null };

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({ ...baseInitSettings, scanningSettings });
    worker.createScanningSession({ inputImageSource: "photo" });

    expect(spies.createScanningSession).toHaveBeenCalledWith({ inputImageSource: "photo", scanningSettings }, userId);
  });

  it("does not pass the loaded OTA resources path to created scanning sessions", async () => {
    const session = createScanningSessionMock<BlinkIdScanningSession>();
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      otaResources: {
        checkForUpdates: true,
        otaResourceProviderUrl: "https://ota.example.com",
      },
    });
    worker.createScanningSession({ inputImageSource: "photo" });

    expect(spies.createScanningSession).toHaveBeenCalledWith(
      {
        inputImageSource: "photo",
      },
      userId,
    );
  });

  it("falls back to hosted resources when the provider request fails", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);
    resolveBlinkIdOtaResourcesMock.mockRejectedValue(new Error("ota-failed"));

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      otaResources: {
        checkForUpdates: true,
        otaResourceProviderUrl: "https://ota.example.com",
      },
    });

    expect(writeBlinkIdOtaResourcesToMemfsLazyMock).toHaveBeenCalledWith({
      resources: [
        {
          filename: "template-database.zzip",
          version: "1.0.0",
          url: "https://example.com/resources/ota-resources/template-database_1.0.zzip",
        },
      ],
      directory: otaResourcesPath,
      fallbackOnError: true,
      timeoutMs: defaultResourceDownloadTimeoutMs,
    });
    expect(otaResourcesWriterMock).toHaveBeenCalledWith(module);
    expect(spies.initializeWithLicenseKey).toHaveBeenCalledOnce();
    expect(spies.initializeSdk).toHaveBeenCalledOnce();
  });

  it("fails initialization when the hosted manifest is unavailable", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);
    resolveBlinkIdOtaResourcesFromLocationMock.mockRejectedValue(new Error("manifest-missing"));

    const worker = new BlinkIdWorker();
    await expect(worker.initBlinkId(baseInitSettings)).rejects.toThrow("manifest-missing");

    expect(writeBlinkIdOtaResourcesToMemfsLazyMock).not.toHaveBeenCalled();
    expect(spies.initializeWithLicenseKey).not.toHaveBeenCalled();
    expect(spies.initializeSdk).not.toHaveBeenCalled();
  });

  it("fails initialization when strict OTA fails", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);
    resolveBlinkIdOtaResourcesMock.mockRejectedValue(new Error("ota-failed"));

    const worker = new BlinkIdWorker();
    await expect(
      worker.initBlinkId({
        ...baseInitSettings,
        otaResources: {
          checkForUpdates: true,
          otaResourceProviderUrl: "https://ota.example.com",
          strict: true,
        },
      }),
    ).rejects.toThrow("ota-failed");

    expect(spies.initializeWithLicenseKey).not.toHaveBeenCalled();
    expect(spies.initializeSdk).not.toHaveBeenCalled();
  });

  describe("with a provider version the selector rejects", () => {
    beforeEach(async () => {
      const { selectBlinkIdOtaResources } = await vi.importActual<typeof import("./otaResources")>("./otaResources");
      selectBlinkIdOtaResourcesMock.mockImplementation(selectBlinkIdOtaResources);
      resolveBlinkIdOtaResourcesMock.mockResolvedValue([
        { filename: "template-database.zzip", version: "latest", url: "provider-template-url" },
      ]);
    });

    it("fails initialization when OTA is strict", async () => {
      const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
        initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      });
      setWasmModuleMock(module);

      const worker = new BlinkIdWorker();
      await expect(worker.initBlinkId({ ...baseInitSettings, otaResources: { strict: true } })).rejects.toThrow(
        "Invalid BlinkID OTA resource version: latest",
      );

      expect(spies.initializeSdk).not.toHaveBeenCalled();
    });

    it("falls back to hosted resources when OTA is not strict", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
        initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      });
      setWasmModuleMock(module);

      const worker = new BlinkIdWorker();
      await worker.initBlinkId({ ...baseInitSettings, otaResources: { strict: false } });

      expect(writeBlinkIdOtaResourcesToMemfsLazyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          resources: [
            {
              filename: "template-database.zzip",
              version: "1.0.0",
              url: "https://example.com/resources/ota-resources/template-database_1.0.zzip",
            },
          ],
          fallbackOnError: true,
        }),
      );
      expect(warn).toHaveBeenCalledWith(
        "BlinkID OTA provider resources were not used. Using hosted resources.",
        expect.objectContaining({ message: "Invalid BlinkID OTA resource version: latest" }),
      );
      expect(spies.initializeSdk).toHaveBeenCalledOnce();
    });
  });

  it("uses ping and baltazar proxies without flushing pinglets on successful init", async () => {
    const proxyUrl = "https://proxy.example.com";
    const licenseUnlockResult = createLicenseUnlockResult({
      unlockResult: "requires-server-permission",
      allowPingProxy: true,
      allowBaltazarProxy: true,
    });
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => licenseUnlockResult),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      microblinkProxyUrl: proxyUrl,
    });

    expect(spies.initializeWithLicenseKey).toHaveBeenCalledOnce();
    expect(validateLicenseProxyPermissionsMock).toHaveBeenCalled();
    expect(sanitizeProxyUrlsMock).toHaveBeenCalledWith(proxyUrl);
    expect(spies.setPingProxyUrl).toHaveBeenCalledWith(`${proxyUrl}/ping`);
    const sanitizedBaltazar = "https://proxy.example.com/api/v2/status/check";
    expect(obtainNewServerPermissionMock).toHaveBeenCalledWith(licenseUnlockResult, sanitizedBaltazar);
    expect(spies.queuePinglet).toHaveBeenCalledOnce();
    expect(obtainNewServerPermissionMock).toHaveBeenCalledOnce();
    expect(spies.submitServerPermission).toHaveBeenCalledOnce();
    expect(spies.initializeSdk).toHaveBeenCalledOnce();
    expect(spies.sendPinglets).not.toHaveBeenCalled();

    // Ping proxy is set before SDK init; permission flow completes before SDK init.
    expect(spies.setPingProxyUrl.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
    expect(obtainNewServerPermissionMock.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
    expect(spies.submitServerPermission.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
    expect(spies.initializeWithLicenseKey.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
  });

  it("throws Error and does not send pinglets when server permission request fails", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() =>
        createLicenseUnlockResult({
          unlockResult: "requires-server-permission",
        }),
      ),
    });
    setWasmModuleMock(module);
    const worker = new BlinkIdWorker();
    // obtainNewServerPermission fails (e.g. network); submitServerPermission is never reached.
    obtainNewServerPermissionMock.mockRejectedValue(new Error("network-error"));
    await expect(worker.initBlinkId(baseInitSettings)).rejects.toThrow(Error);

    expect(spies.initializeWithLicenseKey).toHaveBeenCalledOnce();
    expect(spies.queuePinglet).toHaveBeenCalledOnce();
    expect(spies.sendPinglets).not.toHaveBeenCalled();
    expect(spies.submitServerPermission).not.toHaveBeenCalled();
    expect(spies.initializeSdk).not.toHaveBeenCalled();
    expect(spies.initializeWithLicenseKey.mock.invocationCallOrder[0]).toBeLessThan(
      spies.queuePinglet.mock.invocationCallOrder[0],
    );
  });

  it("throws ServerPermissionError and does not send pinglets when submitServerPermission returns an error", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() =>
        createLicenseUnlockResult({
          unlockResult: "requires-server-permission",
        }),
      ),
    });
    setWasmModuleMock(module);
    const worker = new BlinkIdWorker();
    obtainNewServerPermissionMock.mockResolvedValue("server-permission");
    spies.submitServerPermission.mockReturnValue({ error: "server-error" });

    await expect(worker.initBlinkId(baseInitSettings)).rejects.toThrow(ServerPermissionError);

    expect(spies.initializeWithLicenseKey).toHaveBeenCalledOnce();
    expect(spies.queuePinglet).toHaveBeenCalledOnce();
    expect(obtainNewServerPermissionMock).toHaveBeenCalledOnce();
    expect(spies.submitServerPermission).toHaveBeenCalledWith("server-permission");
    expect(spies.sendPinglets).not.toHaveBeenCalled();
    expect(spies.initializeSdk).not.toHaveBeenCalled();
    expect(spies.initializeWithLicenseKey.mock.invocationCallOrder[0]).toBeLessThan(
      spies.queuePinglet.mock.invocationCallOrder[0],
    );
  });

  it("queues crash pinglet and flushes when initializeSdk fails", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() =>
        createLicenseUnlockResult({
          unlockResult: "requires-server-permission",
        }),
      ),
    });
    setWasmModuleMock(module);
    const worker = new BlinkIdWorker();

    // The init start pinglet is already queued; initializeSdk failure adds ping.error
    // and the init catch block flushes after recording the error.
    spies.initializeSdk.mockImplementation(() => {
      throw new Error("initializeSdk-error");
    });
    await expect(worker.initBlinkId(baseInitSettings)).rejects.toThrow(Error);

    expect(spies.initializeWithLicenseKey).toHaveBeenCalledOnce();
    expect(spies.queuePinglet).toHaveBeenCalledTimes(2);
    expect(spies.sendPinglets).toHaveBeenCalledOnce();
    expect(spies.submitServerPermission).toHaveBeenCalledOnce();
    expect(spies.initializeSdk).toHaveBeenCalledOnce();
    expect(spies.initializeWithLicenseKey.mock.invocationCallOrder[0]).toBeLessThan(
      spies.queuePinglet.mock.invocationCallOrder[0],
    );
    expect(spies.initializeSdk.mock.invocationCallOrder[0]).greaterThan(spies.queuePinglet.mock.invocationCallOrder[0]);
    expect(getLastQueuedPinglet(spies.queuePinglet)).toMatchObject({
      errorType: "Crash",
      errorMessage: "initializeSdk-error",
    });
  });

  it("reports worker error events as crash pinglets after init", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    spies.queuePinglet.mockClear();
    spies.sendPinglets.mockClear();

    getLatestWorkerListener("error")?.({
      error: new Error("boom"),
      message: "boom",
    } as unknown as Event);

    expect(spies.queuePinglet).toHaveBeenCalledTimes(1);
    expect(spies.sendPinglets).toHaveBeenCalledTimes(1);
    expect(getLastQueuedPinglet(spies.queuePinglet)).toMatchObject({
      errorType: "Crash",
      errorMessage: "boom",
    });
  });

  it("reports unhandled rejections as crash pinglets after init", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    spies.queuePinglet.mockClear();
    spies.sendPinglets.mockClear();

    getLatestWorkerListener("unhandledrejection")?.({
      reason: new Error("rejected"),
    } as unknown as Event);

    expect(spies.queuePinglet).toHaveBeenCalledTimes(1);
    expect(spies.sendPinglets).toHaveBeenCalledTimes(1);
    expect(getLastQueuedPinglet(spies.queuePinglet)).toMatchObject({
      errorType: "Crash",
      errorMessage: "rejected",
    });
  });

  it("reports Emscripten aborts as crash pinglets after init", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    spies.queuePinglet.mockClear();
    spies.sendPinglets.mockClear();

    const moduleOverrides = getLastModuleOverrides();
    expect(moduleOverrides?.onAbort).toEqual(expect.any(Function));

    (moduleOverrides?.onAbort as (what: unknown) => void)?.("fatal abort");

    expect(spies.queuePinglet).toHaveBeenCalledTimes(1);
    expect(spies.sendPinglets).toHaveBeenCalledTimes(1);
    expect(getLastQueuedPinglet(spies.queuePinglet)).toMatchObject({
      errorType: "Crash",
      errorMessage: "fatal abort",
    });
  });

  it("reports scanning session creation failures as crash pinglets", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => {
        throw new Error("session-create-failed");
      }),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    spies.queuePinglet.mockClear();
    spies.sendPinglets.mockClear();

    expect(() => worker.createScanningSession()).toThrow("session-create-failed");
    expect(spies.queuePinglet).toHaveBeenCalledTimes(1);
    expect(spies.sendPinglets).toHaveBeenCalledTimes(1);
    expect(getLastQueuedPinglet(spies.queuePinglet)).toMatchObject({
      errorType: "Crash",
      errorMessage: "session-create-failed",
    });
  });

  it("reports thrown process calls as non-fatal pinglets", async () => {
    const session = createScanningSessionMock<BlinkIdScanningSession>({
      process: vi.fn(() => {
        throw new Error("process-failed");
      }),
    });
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession();
    spies.queuePinglet.mockClear();
    spies.sendPinglets.mockClear();

    expect(() => proxySession.process(createFakeImageData())).toThrow("process-failed");
    expect(spies.queuePinglet).toHaveBeenCalledTimes(1);
    expect(spies.sendPinglets).toHaveBeenCalledTimes(1);
    expect(getLastQueuedPinglet(spies.queuePinglet)).toMatchObject({
      errorType: "NonFatal",
      errorMessage: "process-failed",
    });
    expect(getLastQueuedPingletSessionNumber(spies.queuePinglet)).toBe(1);
  });

  it("reports process failures as non-fatal pinglets", async () => {
    const session = createScanningSessionMock<BlinkIdScanningSession>({
      process: vi.fn(() => {
        throw new Error("RuntimeError: Out of bounds memory access");
      }),
    });
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession();
    spies.queuePinglet.mockClear();
    spies.sendPinglets.mockClear();

    expect(() => proxySession.process(createFakeImageData())).toThrow("RuntimeError: Out of bounds memory access");
    expect(spies.queuePinglet).toHaveBeenCalledTimes(1);
    expect(spies.sendPinglets).toHaveBeenCalledTimes(1);
    expect(getLastQueuedPinglet(spies.queuePinglet)).toMatchObject({
      errorType: "NonFatal",
      errorMessage: "RuntimeError: Out of bounds memory access",
    });
    expect(getLastQueuedPingletSessionNumber(spies.queuePinglet)).toBe(1);
  });

  it("reports frame return transfer failures as crash pinglets", async () => {
    const transferSpy = vi.spyOn(Comlink, "transfer").mockImplementationOnce(() => {
      throw new Error("buffer-transfer-failed");
    });
    const session = createScanningSessionMock<BlinkIdScanningSession>({
      process: vi.fn(
        () =>
          ({
            inputImageAnalysisResult: {
              documentClassInfo: {},
              documentRotation: "not-available",
            },
          }) as never,
      ),
    });
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession();
    spies.queuePinglet.mockClear();
    spies.sendPinglets.mockClear();

    expect(() => proxySession.process(createFakeImageData())).toThrow(
      "Failed to transfer frame from worker: buffer-transfer-failed",
    );
    expect(spies.queuePinglet).toHaveBeenCalledTimes(1);
    expect(spies.sendPinglets).toHaveBeenCalledTimes(1);
    expect(getLastQueuedPinglet(spies.queuePinglet)).toMatchObject({
      errorType: "Crash",
      errorMessage: "Failed to transfer frame from worker: buffer-transfer-failed",
    });

    transferSpy.mockRestore();
  });

  // todo
  //   it("reports sentinel process results as non-fatal pinglets", async () => {
  //     const session = createScanningSessionMock<BlinkIdScanningSession>({
  //       process: vi.fn(() => {
  //         throw new Error("document-scanned");
  //       }),
  //     });
  //     const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
  //       initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
  //       createScanningSession: vi.fn(() => session),
  //     });
  //     setWasmModuleMock(module);

  //     const worker = new BlinkIdWorker();
  //     await worker.initBlinkId(baseInitSettings);

  //     const proxySession = worker.createScanningSession();
  //     spies.queuePinglet.mockClear();
  //     spies.sendPinglets.mockClear();

  //     const result = proxySession.process(createFakeImageData());

  //     expect(result).toMatchObject({ error: "document-scanned" });
  //     expect(spies.queuePinglet).toHaveBeenCalledTimes(1);
  //     expect(spies.sendPinglets).toHaveBeenCalledTimes(1);
  //     expect(getLastQueuedPinglet(spies.queuePinglet)).toMatchObject({
  //       errorType: "NonFatal",
  //       errorMessage: "document-scanned",
  //     });
  //     expect(getLastQueuedPingletSessionNumber(spies.queuePinglet)).toBe(1);
  //   });

  it("reports getResult failures as non-fatal pinglets", async () => {
    const session = createScanningSessionMock<BlinkIdScanningSession>({
      getResult: vi.fn(() => {
        throw new Error("get-result-failed");
      }),
    });
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession();
    spies.queuePinglet.mockClear();
    spies.sendPinglets.mockClear();

    await expect(proxySession.getResult()).rejects.toThrow("get-result-failed");
    expect(spies.queuePinglet).toHaveBeenCalledTimes(1);
    expect(spies.sendPinglets).toHaveBeenCalledTimes(1);
    expect(getLastQueuedPinglet(spies.queuePinglet)).toMatchObject({
      errorType: "NonFatal",
      errorMessage: "get-result-failed",
    });
    expect(getLastQueuedPingletSessionNumber(spies.queuePinglet)).toBe(1);
  });

  it("calls wasm getResult without custom settings when resolver is not configured", async () => {
    const session = createScanningSessionMock<BlinkIdScanningSession>({
      getResult: vi.fn(),
    });
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession();
    await proxySession.getResult();

    expect(session.getResult).toHaveBeenCalledWith();
  });

  it("resolves redaction settings in worker from cached class info before getResult", async () => {
    const documentClassInfo = {
      country: { id: "germany", rawValue: "GERMANY" },
      region: undefined,
      documentType: { id: "id", rawValue: "ID" },
      countryName: "Germany",
      isoNumericCountryCode: "276",
      isoAlpha2CountryCode: "DE",
      isoAlpha3CountryCode: "DEU",
    } satisfies DocumentClassInfo;
    const processResult = {
      inputImageAnalysisResult: {
        documentClassInfo,
        documentRotation: "not-available",
      },
    } as BlinkIdProcessResult;
    const redactionSettings = {
      mode: "result-fields-only",
      fields: ["lastName"],
      redactMrz: false,
      redactBarcode: false,
    } satisfies RedactionSettings;
    const redactionSettingsResolver = vi.fn(() => redactionSettings);
    const session = createScanningSessionMock<BlinkIdScanningSession>({
      process: vi.fn(() => processResult),
      getResult: vi.fn(),
    });
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession(undefined, {
      redactionSettingsResolver,
    });
    proxySession.process(createFakeImageData());
    await proxySession.getResult();

    expect(redactionSettingsResolver).toHaveBeenCalledWith(documentClassInfo, expect.any(Function));
    expect(session.getResult).toHaveBeenCalledWith(redactionSettings);
  });

  it("keeps SDK default redaction when resolver returns undefined", async () => {
    const documentClassInfo = {
      country: { id: "germany", rawValue: "GERMANY" },
      region: undefined,
      documentType: { id: "id", rawValue: "ID" },
      countryName: "Germany",
      isoNumericCountryCode: "276",
      isoAlpha2CountryCode: "DE",
      isoAlpha3CountryCode: "DEU",
    } satisfies DocumentClassInfo;
    const processResult = {
      inputImageAnalysisResult: {
        documentClassInfo,
        documentRotation: "not-available",
      },
    } as BlinkIdProcessResult;
    const redactionSettingsResolver = vi.fn(() => null);

    const session = createScanningSessionMock<BlinkIdScanningSession>({
      process: vi.fn(() => processResult),
      getResult: vi.fn(),
    });
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession(undefined, {
      redactionSettingsResolver,
    });
    proxySession.process(createFakeImageData());
    await proxySession.getResult();

    expect(redactionSettingsResolver).toHaveBeenCalledWith(documentClassInfo, expect.any(Function));
    expect(session.getResult).toHaveBeenCalledWith();
  });

  it("does not resolve redaction settings after reset clears cached class info", async () => {
    const documentClassInfo = {
      country: { id: "germany", rawValue: "GERMANY" },
      region: undefined,
      documentType: { id: "id", rawValue: "ID" },
      countryName: "Germany",
      isoNumericCountryCode: "276",
      isoAlpha2CountryCode: "DE",
      isoAlpha3CountryCode: "DEU",
    } satisfies DocumentClassInfo;
    const processResult = {
      inputImageAnalysisResult: {
        documentClassInfo,
        documentRotation: "not-available",
      },
    } as BlinkIdProcessResult;
    const redactionSettings = {
      mode: "result-fields-only",
      fields: ["lastName"],
      redactMrz: false,
      redactBarcode: false,
    } satisfies RedactionSettings;
    const redactionSettingsResolver = vi.fn(() => redactionSettings);
    const session = createScanningSessionMock<BlinkIdScanningSession>({
      process: vi.fn(() => processResult),
      getResult: vi.fn(),
      reset: vi.fn(),
    });
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession(undefined, {
      redactionSettingsResolver,
    });
    proxySession.process(createFakeImageData());
    proxySession.reset();
    await proxySession.getResult();

    expect(redactionSettingsResolver).not.toHaveBeenCalled();
    expect(session.getResult).toHaveBeenCalledWith();
  });

  it("rejects getResult when redaction resolver rejects", async () => {
    const documentClassInfo = {
      country: { id: "germany", rawValue: "GERMANY" },
      region: undefined,
      documentType: { id: "id", rawValue: "ID" },
      countryName: "Germany",
      isoNumericCountryCode: "276",
      isoAlpha2CountryCode: "DE",
      isoAlpha3CountryCode: "DEU",
    } satisfies DocumentClassInfo;
    const processResult = {
      inputImageAnalysisResult: {
        documentClassInfo,
        documentRotation: "not-available",
      },
    } as BlinkIdProcessResult;
    const redactionSettingsResolver = vi.fn(() => Promise.reject(new Error("resolver-failed")));
    const session = createScanningSessionMock<BlinkIdScanningSession>({
      process: vi.fn(() => processResult),
      getResult: vi.fn(),
    });
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession(undefined, {
      redactionSettingsResolver,
    });
    proxySession.process(createFakeImageData());

    await expect(proxySession.getResult()).rejects.toThrow("resolver-failed");
    expect(session.getResult).not.toHaveBeenCalled();
  });

  it("getDefaultRedactionSettings is correctly passed to the resolver by the worker", async () => {
    const documentClassInfo = {
      country: { id: "germany", rawValue: "GERMANY" },
      region: undefined,
      documentType: { id: "id", rawValue: "ID" },
      countryName: "Germany",
      isoNumericCountryCode: "276",
      isoAlpha2CountryCode: "DE",
      isoAlpha3CountryCode: "DEU",
    } satisfies DocumentClassInfo;
    const processResult = {
      inputImageAnalysisResult: {
        documentClassInfo,
        documentRotation: "not-available",
      },
    } as BlinkIdProcessResult;

    const defaultRedactionSettings = {
      fields: ["firstName"],
      mode: "full-result",
      redactBarcode: false,
      redactMrz: false,
    } satisfies RedactionSettings;

    const redactionSettingsResolver = vi.fn<RedactionSettingsResolver>(async (classInfo, getDefaultSettings) => {
      const defaultSettings = await getDefaultSettings(classInfo);

      return {
        ...defaultSettings,
        redactBarcode: true,
        fields: [...(defaultSettings?.fields ?? []), "lastName"],
      };
    });

    const session = createScanningSessionMock<BlinkIdScanningSession>({
      process: vi.fn(() => processResult),
      getResult: vi.fn(),
    });
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
      getDefaultRedactionSettings: () => defaultRedactionSettings,
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();

    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession(undefined, {
      redactionSettingsResolver,
    });
    proxySession.process(createFakeImageData());

    await proxySession.getResult();

    expect(session.getResult).toHaveBeenCalledWith({
      ...defaultRedactionSettings,
      redactBarcode: true,
      fields: ["firstName", "lastName"],
    });
  });

  it("explicit undefined field in redactionSettingsResolver keeps the default", async () => {
    const documentClassInfo = {
      country: { id: "germany", rawValue: "GERMANY" },
      region: undefined,
      documentType: { id: "id", rawValue: "ID" },
      countryName: "Germany",
      isoNumericCountryCode: "276",
      isoAlpha2CountryCode: "DE",
      isoAlpha3CountryCode: "DEU",
    } satisfies DocumentClassInfo;
    const processResult = {
      inputImageAnalysisResult: {
        documentClassInfo,
        documentRotation: "not-available",
      },
    } as BlinkIdProcessResult;

    const defaultRedactionSettings = {
      fields: ["firstName"],
      mode: "full-result",
      redactBarcode: false,
      redactMrz: false,
    } satisfies RedactionSettings;

    const redactionSettingsResolver = vi.fn<RedactionSettingsResolver>(async (classInfo, getDefaultSettings) => {
      const defaultSettings = await getDefaultSettings(classInfo);

      return {
        ...defaultSettings,
        mode: undefined,
        redactBarcode: undefined,
        redactMrz: undefined,
      };
    });

    const session = createScanningSessionMock<BlinkIdScanningSession>({
      process: vi.fn(() => processResult),
      getResult: vi.fn(),
    });
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
      getDefaultRedactionSettings: () => defaultRedactionSettings,
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();

    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession(undefined, {
      redactionSettingsResolver,
    });
    proxySession.process(createFakeImageData());

    await proxySession.getResult();

    expect(session.getResult).toHaveBeenCalledWith({
      ...defaultRedactionSettings,
    });
  });

  it("does not reproject cached class info after a detection-failed document swap", async () => {
    const documentClassInfo = {
      country: { id: "germany", rawValue: "GERMANY" },
      region: undefined,
      documentType: { id: "id", rawValue: "ID" },
      countryName: "Germany",
      isoNumericCountryCode: "276",
      isoAlpha2CountryCode: "DE",
      isoAlpha3CountryCode: "DEU",
    } satisfies DocumentClassInfo;
    const classifiedResult = {
      inputImageAnalysisResult: {
        processingStatus: "awaiting-other-side",
        documentClassInfo,
        documentRotation: "not-available",
      },
    } as unknown as BlinkIdProcessResult;
    const swapResult = {
      inputImageAnalysisResult: {
        processingStatus: "detection-failed",
        documentClassInfo: undefined,
        documentRotation: "not-available",
      },
    } as unknown as BlinkIdProcessResult;
    const session = createScanningSessionMock<BlinkIdScanningSession>({
      process: vi.fn().mockReturnValueOnce(classifiedResult).mockReturnValueOnce(swapResult),
    });
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession();
    proxySession.process(createFakeImageData());
    const swapProcessResult = proxySession.process(createFakeImageData()) as BlinkIdProcessResult;

    expect(swapProcessResult.inputImageAnalysisResult.documentClassInfo).toBeUndefined();
  });

  it("does not reproject cached class info after a stability-test-failed document swap", async () => {
    const documentClassInfo = {
      country: { id: "germany", rawValue: "GERMANY" },
      region: undefined,
      documentType: { id: "id", rawValue: "ID" },
      countryName: "Germany",
      isoNumericCountryCode: "276",
      isoAlpha2CountryCode: "DE",
      isoAlpha3CountryCode: "DEU",
    } satisfies DocumentClassInfo;
    const classifiedResult = {
      inputImageAnalysisResult: {
        processingStatus: "awaiting-other-side",
        documentClassInfo,
        documentRotation: "not-available",
      },
    } as unknown as BlinkIdProcessResult;
    const swapResult = {
      inputImageAnalysisResult: {
        processingStatus: "stability-test-failed",
        documentClassInfo: undefined,
        documentRotation: "not-available",
      },
    } as unknown as BlinkIdProcessResult;
    const session = createScanningSessionMock<BlinkIdScanningSession>({
      process: vi.fn().mockReturnValueOnce(classifiedResult).mockReturnValueOnce(swapResult),
    });
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession();
    proxySession.process(createFakeImageData());
    const swapProcessResult = proxySession.process(createFakeImageData()) as BlinkIdProcessResult;

    expect(swapProcessResult.inputImageAnalysisResult.documentClassInfo).toBeUndefined();
  });

  it("does not resolve redaction settings when documentClassInfo is absent", async () => {
    const processResult = {
      inputImageAnalysisResult: {
        processingStatus: "detection-failed",
        documentClassInfo: undefined,
        documentRotation: "not-available",
      },
    } as unknown as BlinkIdProcessResult;
    const redactionSettingsResolver = vi.fn();
    const session = createScanningSessionMock<BlinkIdScanningSession>({
      process: vi.fn(() => processResult),
      getResult: vi.fn(),
    });
    const { module } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession(undefined, {
      redactionSettingsResolver,
    });
    proxySession.process(createFakeImageData());
    await proxySession.getResult();

    expect(redactionSettingsResolver).not.toHaveBeenCalled();
    expect(session.getResult).toHaveBeenCalledWith();
  });

  it("reports reset failures as non-fatal pinglets", async () => {
    const session = createScanningSessionMock<BlinkIdScanningSession>({
      reset: vi.fn(() => {
        throw new Error("reset-failed");
      }),
    });
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() => createLicenseUnlockResult()),
      createScanningSession: vi.fn(() => session),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId(baseInitSettings);

    const proxySession = worker.createScanningSession();
    spies.queuePinglet.mockClear();
    spies.sendPinglets.mockClear();

    expect(() => proxySession.reset()).toThrow("reset-failed");
    expect(spies.queuePinglet).toHaveBeenCalledTimes(1);
    expect(spies.sendPinglets).toHaveBeenCalledTimes(1);
    expect(getLastQueuedPinglet(spies.queuePinglet)).toMatchObject({
      errorType: "NonFatal",
      errorMessage: "reset-failed",
    });
    expect(getLastQueuedPingletSessionNumber(spies.queuePinglet)).toBe(1);
  });

  it("uses baltazar proxy for server permission and does not set ping proxy URL", async () => {
    const proxyUrl = "https://proxy.example.com";
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() =>
        createLicenseUnlockResult({
          unlockResult: "requires-server-permission",
          allowBaltazarProxy: true,
        }),
      ),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();
    await worker.initBlinkId({
      ...baseInitSettings,
      microblinkProxyUrl: proxyUrl,
    });

    expect(spies.initializeWithLicenseKey).toHaveBeenCalledOnce();
    expect(validateLicenseProxyPermissionsMock).toHaveBeenCalled();
    expect(sanitizeProxyUrlsMock).toHaveBeenCalledWith(proxyUrl);
    expect(spies.setPingProxyUrl).not.toHaveBeenCalled();
    expect(obtainNewServerPermissionMock).toHaveBeenCalledWith(
      expect.anything(),
      "https://proxy.example.com/api/v2/status/check",
    );
    expect(spies.queuePinglet).toHaveBeenCalledOnce();
    expect(obtainNewServerPermissionMock).toHaveBeenCalledOnce();
    expect(spies.submitServerPermission).toHaveBeenCalledOnce();
    expect(spies.initializeSdk).toHaveBeenCalledOnce();
    expect(spies.sendPinglets).not.toHaveBeenCalled();

    // allowPingProxy is false so ping proxy is not set; permission flow order unchanged.
    expect(obtainNewServerPermissionMock.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
    expect(spies.submitServerPermission.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
    expect(spies.initializeWithLicenseKey.mock.invocationCallOrder[0]).toBeLessThan(
      spies.initializeSdk.mock.invocationCallOrder[0],
    );
  });

  it("throws LicenseError and does not send pinglets when license is invalid", async () => {
    const { module, spies } = createWasmModuleMock<BlinkIdWasmModule>({
      initializeWithLicenseKey: vi.fn(() =>
        createLicenseUnlockResult({
          licenseError: "INVALID_LICENSE",
          unlockResult: "invalid",
        }),
      ),
    });
    setWasmModuleMock(module);

    const worker = new BlinkIdWorker();

    await expect(worker.initBlinkId(baseInitSettings)).rejects.toThrow(LicenseError);

    expect(spies.initializeWithLicenseKey).toHaveBeenCalledOnce();
    expect(spies.queuePinglet).toHaveBeenCalledOnce();
    expect(spies.sendPinglets).not.toHaveBeenCalled();
    expect(spies.submitServerPermission).not.toHaveBeenCalled();
    expect(spies.initializeSdk).not.toHaveBeenCalled();
    expect(spies.initializeWithLicenseKey.mock.invocationCallOrder[0]).toBeLessThan(
      spies.queuePinglet.mock.invocationCallOrder[0],
    );
  });
});
