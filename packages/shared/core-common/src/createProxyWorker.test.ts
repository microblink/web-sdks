/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { releaseProxy } from "comlink";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { remoteWorker, wrapMock } = vi.hoisted(() => {
  const remoteWorker = {
    createScanningSession:
      vi.fn<() => Promise<{ process: (image: ImageData) => unknown; getResult?: () => unknown }>>(),
    init: vi.fn<() => Promise<void>>(),
    terminate: vi.fn<() => Promise<void>>(),
  };

  return {
    remoteWorker,
    wrapMock: vi.fn(() => remoteWorker),
  };
});

vi.mock("comlink", async (importOriginal) => ({
  ...(await importOriginal<typeof import("comlink")>()),
  wrap: wrapMock,
}));

vi.mock("./getCrossOriginWorkerURL", () => ({
  getCrossOriginWorkerURL: vi.fn().mockResolvedValue("blob:worker"),
}));

import { createProxyWorker } from "./createProxyWorker";

const neverSettles = () =>
  new Promise<void>(() => {
    /* never settles */
  });

class FakeWorker extends EventTarget {
  static instances: FakeWorker[] = [];
  onerror: ((event: ErrorEvent) => void) | null = null;
  terminate = vi.fn();

  constructor() {
    super();
    FakeWorker.instances.push(this);
  }

  crash(message: string) {
    const event = new ErrorEvent("error", { message });
    this.onerror?.(event);
    this.dispatchEvent(event);
  }
}

const loadWorker = async () => {
  const proxyWorker = await createProxyWorker<typeof remoteWorker>("https://example.com/", "test-worker.js");
  const [worker] = FakeWorker.instances;

  return { proxyWorker, worker };
};

describe("createProxyWorker", () => {
  beforeEach(() => {
    FakeWorker.instances = [];
    vi.stubGlobal("Worker", FakeWorker);
    vi.spyOn(console, "error").mockImplementation(() => {
      /* noop */
    });
    Object.assign(remoteWorker, { [releaseProxy]: vi.fn() });
    remoteWorker.init.mockResolvedValue(undefined);
    remoteWorker.terminate.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("forwards calls to the worker", async () => {
    const { proxyWorker } = await loadWorker();

    await expect(proxyWorker.init()).resolves.toBeUndefined();
    expect(remoteWorker.init).toHaveBeenCalledOnce();
  });

  it("force-terminates the worker after it shuts down gracefully", async () => {
    const { proxyWorker, worker } = await loadWorker();

    await proxyWorker.terminate();

    expect(remoteWorker.terminate).toHaveBeenCalledOnce();
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("force-terminates the worker when graceful shutdown does not settle", async () => {
    vi.useFakeTimers();
    remoteWorker.terminate.mockReturnValue(neverSettles());
    const { proxyWorker, worker } = await loadWorker();

    const terminating = proxyWorker.terminate();
    expect(worker.terminate).not.toHaveBeenCalled();
    await vi.runAllTimersAsync();
    await terminating;

    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("force-terminates the worker after it has crashed", async () => {
    const { proxyWorker, worker } = await loadWorker();
    remoteWorker.terminate.mockImplementation(() => {
      throw new Error("Proxy has been released and is not useable");
    });
    worker.crash("Uncaught RuntimeError: unreachable");

    await proxyWorker.terminate();

    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("rejects pending calls when the worker crashes", async () => {
    remoteWorker.init.mockReturnValue(neverSettles());
    const { proxyWorker, worker } = await loadWorker();

    const initializing = proxyWorker.init();
    worker.crash("Uncaught RuntimeError: unreachable");

    await expect(initializing).rejects.toThrow("Uncaught RuntimeError: unreachable");
  });

  it("rejects pending session calls when the worker crashes", async () => {
    const session = { getResult: vi.fn(neverSettles), process: vi.fn(neverSettles) };
    remoteWorker.createScanningSession.mockResolvedValue(session);
    const { proxyWorker, worker } = await loadWorker();
    const scanningSession = await proxyWorker.createScanningSession();

    const processing = scanningSession.process(new ImageData(1, 1));
    const gettingResult = scanningSession.getResult();
    worker.crash("Uncaught RuntimeError: unreachable");

    await expect(processing).rejects.toThrow("Uncaught RuntimeError: unreachable");
    await expect(gettingResult).rejects.toThrow("Uncaught RuntimeError: unreachable");
  });

  it("stops watching for a crash once a call settles", async () => {
    const session = { process: vi.fn().mockResolvedValue("frame result") };
    remoteWorker.createScanningSession.mockResolvedValue(session);
    const { proxyWorker, worker } = await loadWorker();
    const scanningSession = await proxyWorker.createScanningSession();
    const addListener = vi.spyOn(worker, "addEventListener");
    const removeListener = vi.spyOn(worker, "removeEventListener");

    for (let frame = 0; frame < 100; frame++) {
      await scanningSession.process(new ImageData(1, 1));
    }

    expect(addListener).toHaveBeenCalledTimes(100);
    expect(removeListener).toHaveBeenCalledTimes(100);
  });

  it("rejects pending calls when the worker script fails to load", async () => {
    remoteWorker.init.mockReturnValue(neverSettles());
    const { proxyWorker, worker } = await loadWorker();

    const initializing = proxyWorker.init();
    worker.dispatchEvent(new Event("error"));

    await expect(initializing).rejects.toThrow("Uncaught worker error");
  });

  it("does not report an unhandled rejection when the worker crashes while idle", async () => {
    const { proxyWorker, worker } = await loadWorker();
    await proxyWorker.init();

    worker.crash("late error");
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(worker.terminate).not.toHaveBeenCalled();
  });
});
