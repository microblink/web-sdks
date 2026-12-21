/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type {
  BlinkIdVerifySessionResult,
  Consent,
  PreparedVerifyRequest,
  ResultDataMode,
  VerifyApiResult,
} from "@microblink/blinkid-verify-wasm";
import type { CameraCaptureHooks } from "@microblink/blinkid-verify-wasm/browser";
import type { ProcessResultWithBuffer, WorkerScanningSession } from "@microblink/blinkid-verify-worker";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { BlinkIdVerifyCore, BlinkIdVerifyInitSettings } from "./BlinkIdVerifyCore";

const {
  captureLifecycle,
  captureRuntime,
  createCaptureLifecycleMock,
  createCaptureRuntimeMock,
  createProxyWorkerMock,
  getUserIdMock,
  proxyMock,
  remoteWorker,
} = vi.hoisted(() => {
  const initBlinkIdVerify = vi.fn();
  const createProxyWorkerMock = vi.fn();
  const getUserIdMock = vi.fn(() => "user-123");
  const proxyMock = vi.fn((callback: unknown) => callback);
  const captureLifecycle = { hooks: {} };
  const createCaptureLifecycleMock = vi.fn<() => typeof captureLifecycle>(() => captureLifecycle);
  const captureRuntime = {
    setCameraSource: vi.fn(),
    process: vi.fn((_image: ImageData) => Promise.resolve({ processed: true })),
    finish: vi.fn(),
    reset: vi.fn(() => Promise.resolve()),
    dispose: vi.fn(),
  };
  const createCaptureRuntimeMock = vi.fn((_options: unknown) => captureRuntime);

  return {
    captureLifecycle,
    captureRuntime,
    createCaptureLifecycleMock,
    createCaptureRuntimeMock,
    createProxyWorkerMock,
    getUserIdMock,
    proxyMock,
    remoteWorker: { initBlinkIdVerify, createScanningSession: vi.fn(), terminate: vi.fn() },
  };
});

vi.mock("@microblink/core-common/createProxyWorker", () => ({
  createProxyWorker: createProxyWorkerMock,
}));

vi.mock("@microblink/core-common/getUserId", () => ({
  getUserId: getUserIdMock,
}));

vi.mock("comlink", () => ({
  proxy: proxyMock,
  transfer: <T>(value: T) => value,
}));

vi.mock("@microblink/blinkid-verify-wasm/browser", () => ({
  createCaptureLifecycle: createCaptureLifecycleMock,
  createCaptureRuntime: createCaptureRuntimeMock,
}));

import { loadBlinkIdVerifyCore } from "./BlinkIdVerifyCore";

type Expect<T extends true> = T;
type HasKey<T, K extends PropertyKey> = K extends keyof T ? true : false;
type ScanningSession = Awaited<ReturnType<BlinkIdVerifyCore["createScanningSession"]>>;

type Promised<T> = T extends (...args: infer Args) => infer Result ? (...args: Args) => Promise<Awaited<Result>> : T;

type DocumentWorkerCalls = {
  [Key in Exclude<
    keyof WorkerScanningSession,
    "ingestSignalBatch" | "restartSignalIngestion" | "stopSignalIngestion"
  >]: Promised<WorkerScanningSession[Key]>;
};

type DocumentSession = Omit<DocumentWorkerCalls, "process" | "getResult" | "prepareVerifyRequest" | "submitResult"> & {
  process: (image: ImageData) => Promise<ProcessResultWithBuffer>;
  getResult: (consent?: Consent, resultDataMode?: ResultDataMode) => Promise<BlinkIdVerifySessionResult>;
  prepareVerifyRequest: (consent?: Consent) => Promise<PreparedVerifyRequest>;
  submitResult: (consent?: Consent) => Promise<VerifyApiResult>;
  setCameraSource: (videoElement: HTMLVideoElement | undefined, track: MediaStreamTrack | undefined) => void;
  getCameraCaptureHooks: () => CameraCaptureHooks | undefined;
};

type SameKeys<Left, Right> = keyof Left extends keyof Right ? (keyof Right extends keyof Left ? true : false) : false;

type ArgCountWithin<T extends (...args: never[]) => unknown, Allowed extends number> =
  Exclude<Parameters<T>["length"], Allowed> extends never ? true : false;

type _SessionHasSubmit = Expect<HasKey<ScanningSession, "submitResult">>;
type _SessionHasPrepare = Expect<HasKey<ScanningSession, "prepareVerifyRequest">>;
type _SessionHasCameraSource = Expect<HasKey<ScanningSession, "setCameraSource">>;
type _SessionMatchesDocumentApi = Expect<SameKeys<ScanningSession, DocumentSession>>;
type _SessionAcceptsDocumentCalls = Expect<ScanningSession extends DocumentSession ? true : false>;
type _ProcessOmitsBatch = Expect<ArgCountWithin<ScanningSession["process"], 1>>;
type _GetResultOmitsBatch = Expect<ArgCountWithin<ScanningSession["getResult"], 0 | 1 | 2>>;
type _PrepareOmitsBatch = Expect<ArgCountWithin<ScanningSession["prepareVerifyRequest"], 0 | 1>>;
type _SubmitOmitsBatch = Expect<ArgCountWithin<ScanningSession["submitResult"], 0 | 1>>;
type _SessionOmitsIngest = Expect<HasKey<ScanningSession, "ingestSignalBatch"> extends false ? true : false>;
type _SessionOmitsRestart = Expect<HasKey<ScanningSession, "restartSignalIngestion"> extends false ? true : false>;
type _SessionOmitsStop = Expect<HasKey<ScanningSession, "stopSignalIngestion"> extends false ? true : false>;
type _InitOmitsVerifyApi = Expect<HasKey<BlinkIdVerifyInitSettings, "verifyApi"> extends false ? true : false>;

describe("loadBlinkIdVerifyCore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createProxyWorkerMock.mockResolvedValue(remoteWorker);
    remoteWorker.initBlinkIdVerify.mockResolvedValue(undefined);
  });

  it("resolves an omitted verifyApiBaseUrl to the page origin", async () => {
    const settings: BlinkIdVerifyInitSettings = { licenseKey: "test-key" };

    const result = await loadBlinkIdVerifyCore(settings);

    expect(result.initBlinkIdVerify).toBe(remoteWorker.initBlinkIdVerify);
    expect(getUserIdMock).toHaveBeenCalledWith("blinkid-verify-userid");
    expect(settings).not.toHaveProperty("userId");
    expect(settings).not.toHaveProperty("verifyApiBaseUrl");
    expect(settings.resourcesLocation).toBe(window.location.href);
    expect(remoteWorker.initBlinkIdVerify).toHaveBeenCalledWith(
      {
        ...settings,
        userId: "user-123",
        verifyApiBaseUrl: window.location.origin,
      },
      undefined,
    );
  });

  it("resolves a relative verifyApiBaseUrl against the page URL", async () => {
    const rawVerifyApiBaseUrl = "custom-verify";
    const settings: BlinkIdVerifyInitSettings = {
      licenseKey: "test-key",
      verifyApiBaseUrl: rawVerifyApiBaseUrl,
    };
    const resolvedVerifyApiBaseUrl = new URL(rawVerifyApiBaseUrl, window.location.href).toString().replace(/\/+$/, "");

    await loadBlinkIdVerifyCore(settings);

    expect(resolvedVerifyApiBaseUrl).not.toBe(rawVerifyApiBaseUrl);
    expect(resolvedVerifyApiBaseUrl.startsWith(window.location.origin)).toBe(true);
    expect(remoteWorker.initBlinkIdVerify).toHaveBeenCalledWith(
      expect.objectContaining({
        licenseKey: "test-key",
        userId: "user-123",
        verifyApiBaseUrl: resolvedVerifyApiBaseUrl,
      }),
      undefined,
    );
    expect(settings.verifyApiBaseUrl).toBe(rawVerifyApiBaseUrl);
  });

  it("uses an absolute verifyApiBaseUrl and strips a trailing slash", async () => {
    const rawVerifyApiBaseUrl = "https://verify.example.com/tenant/";
    const settings: BlinkIdVerifyInitSettings = {
      licenseKey: "test-key",
      verifyApiBaseUrl: rawVerifyApiBaseUrl,
    };

    await loadBlinkIdVerifyCore(settings);

    expect(remoteWorker.initBlinkIdVerify).toHaveBeenCalledWith(
      expect.objectContaining({
        licenseKey: "test-key",
        userId: "user-123",
        verifyApiBaseUrl: "https://verify.example.com/tenant",
      }),
      undefined,
    );
    expect(settings.verifyApiBaseUrl).toBe(rawVerifyApiBaseUrl);
  });

  it("terminates the worker when initialization fails", async () => {
    const initError = new Error("License unlock error");
    remoteWorker.initBlinkIdVerify.mockRejectedValue(initError);

    await expect(loadBlinkIdVerifyCore({ licenseKey: "test-key" })).rejects.toMatchObject({
      message: "Failed to initialize BlinkID Verify",
      cause: initError,
    });
    expect(remoteWorker.terminate).toHaveBeenCalledOnce();
  });

  it("ignores a client-supplied ping userId", async () => {
    const settings = { licenseKey: "test-key", userId: "integrator-user" };

    await loadBlinkIdVerifyCore(settings);

    expect(getUserIdMock).toHaveBeenCalledWith("blinkid-verify-userid");
    expect(remoteWorker.initBlinkIdVerify).toHaveBeenCalledWith(
      expect.objectContaining({
        licenseKey: "test-key",
        userId: "user-123",
        verifyApiBaseUrl: window.location.origin,
      }),
      undefined,
    );
  });
});

describe("camera source session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createProxyWorkerMock.mockResolvedValue(remoteWorker);
    remoteWorker.initBlinkIdVerify.mockResolvedValue(undefined);
  });

  async function createSession() {
    const session = {
      process: vi.fn((_image: ImageData) => Promise.resolve({})),
      getResult: vi.fn(() => Promise.resolve({ serializedPayload: {} })),
      prepareVerifyRequest: vi.fn(() => Promise.resolve({})),
      submitResult: vi.fn(() => Promise.resolve({})),
      reset: vi.fn(() => Promise.resolve()),
      delete: vi.fn(() => Promise.resolve()),
      restartSignalIngestion: vi.fn(() => Promise.resolve()),
      stopSignalIngestion: vi.fn(() => Promise.resolve()),
      ingestSignalBatch: vi.fn((_batch: Uint8Array<ArrayBuffer>) => Promise.resolve()),
    };
    remoteWorker.createScanningSession = vi.fn(() => Promise.resolve(session));

    const core = await loadBlinkIdVerifyCore({ licenseKey: "test-key" });
    const created = await core.createScanningSession();

    return { core, created, session };
  }

  const frame: ImageData = { data: new Uint8ClampedArray(4), width: 1, height: 1, colorSpace: "srgb" };

  it("connects the browser runtime to the worker session with the core capture lifecycle", async () => {
    const { session } = await createSession();

    expect(createCaptureLifecycleMock).toHaveBeenCalledOnce();
    expect(createCaptureRuntimeMock).toHaveBeenCalledWith({ captureLifecycle, transport: session });
  });

  it("sends camera sources and frames through the browser runtime", async () => {
    const { created, session } = await createSession();
    const video = {} as HTMLVideoElement;
    const track = {} as MediaStreamTrack;

    created.setCameraSource(video, track);

    expect(captureRuntime.setCameraSource).toHaveBeenCalledWith(video, track);
    await expect(created.process(frame)).resolves.toEqual({ processed: true });
    expect(captureRuntime.process).toHaveBeenCalledWith(frame);
    expect(session.process).not.toHaveBeenCalled();
  });

  it("rejects frames until a camera source is set, so a missing integration step cannot hang the scan", async () => {
    const { created } = await createSession();

    await expect(created.process(frame)).rejects.toThrow("setCameraSource");
    expect(captureRuntime.process).not.toHaveBeenCalled();

    created.setCameraSource(undefined, undefined);

    await expect(created.process(frame)).resolves.toEqual({ processed: true });
  });

  it.each([
    { call: "getResult", args: ["consent", "full"] },
    { call: "prepareVerifyRequest", args: ["consent"] },
    { call: "submitResult", args: ["consent"] },
  ] as const)("finishes the capture runtime before $call generates the payload", async ({ call, args }) => {
    const { created, session } = await createSession();
    const method = created[call] as (...values: unknown[]) => Promise<unknown>;

    await method.apply(created, [...args]);

    expect(session[call]).toHaveBeenCalledWith(...args);
    expect(captureRuntime.finish).toHaveBeenCalledOnce();
    expect(captureRuntime.finish.mock.invocationCallOrder[0]).toBeLessThan(session[call].mock.invocationCallOrder[0]);
  });

  it("resets the session through the browser runtime", async () => {
    const { created, session } = await createSession();

    await created.reset();

    expect(captureRuntime.reset).toHaveBeenCalledOnce();
    expect(session.reset).not.toHaveBeenCalled();
  });

  it("disposes the capture runtime before the session is deleted", async () => {
    const { created, session } = await createSession();

    await created.delete();

    expect(session.delete).toHaveBeenCalledOnce();
    expect(captureRuntime.dispose.mock.invocationCallOrder[0]).toBeLessThan(session.delete.mock.invocationCallOrder[0]);
  });

  it("exposes the capture hooks of the core lifecycle", async () => {
    const { core, created } = await createSession();

    expect(core.getCameraCaptureHooks()).toBe(captureLifecycle.hooks);
    expect(created.getCameraCaptureHooks()).toBe(captureLifecycle.hooks);
  });

  it("collects without capture hooks when the capture lifecycle cannot be created", async () => {
    createCaptureLifecycleMock.mockImplementationOnce(() => {
      throw new Error("lifecycle failed");
    });
    const { core, created, session } = await createSession();

    expect(core.getCameraCaptureHooks()).toBeUndefined();
    expect(created.getCameraCaptureHooks()).toBeUndefined();
    expect(createCaptureRuntimeMock).toHaveBeenCalledWith({ captureLifecycle: undefined, transport: session });
  });
});
