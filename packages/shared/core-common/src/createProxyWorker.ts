/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { Remote } from "comlink";
import { proxy as comlinkProxy, releaseProxy, transfer, wrap } from "comlink";
import { oneLineTrim } from "common-tags";

import { getCrossOriginWorkerURL } from "./getCrossOriginWorkerURL";

export const FRAME_TRANSFER_ERROR_NAME = "FrameTransferError";

export class FrameTransferError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = FRAME_TRANSFER_ERROR_NAME;
  }
}

const createFrameTransferError = (message: string, error: unknown) => {
  const causeMessage = error instanceof Error && error.message ? `: ${error.message}` : "";

  if (error instanceof Error) {
    return new FrameTransferError(`${message}${causeMessage}`, {
      cause: error,
    });
  }

  return new FrameTransferError(`${message}${causeMessage}`);
};

/**
 * Proxies an object with function properties to a Comlink proxy.
 *
 * @param value Object to proxy
 * @returns Proxied object
 */
const proxyObjectWithFunctionProperties = <T>(value: T): T => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }

  const entries = Object.entries(value as Record<string, unknown>);
  const hasFunctionProperty = entries.some(([, entryValue]) => typeof entryValue === "function");

  if (!hasFunctionProperty) {
    return value;
  }

  return comlinkProxy({ ...(value as Record<string, unknown>) }) as T;
};

/**
 * Checks if a URL is a data URL
 *
 * @param url URL to check
 * @returns Boolean indicating if it's a data URL
 */
const isDataUrl = (url: string): boolean => {
  return url.startsWith("data:");
};

/**
 * Checks if a URL is a blob URL
 *
 * @param url URL to check
 * @returns Boolean indicating if it's a blob URL
 */
const isBlobUrl = (url: string): boolean => {
  return url.startsWith("blob:");
};

/**
 * Checks if a URL needs HTTP validation
 *
 * @param url URL to check
 * @returns Boolean indicating if HTTP validation is needed
 */
const needsHttpValidation = (url: string): boolean => {
  return !isDataUrl(url) && !isBlobUrl(url);
};

/**
 * Validates a worker file via HTTP request
 *
 * @param workerUrl URL of the worker file
 * @throws Error if the worker file is not valid
 */
const validateHttpWorkerFile = async (workerUrl: string): Promise<void> => {
  const response = await fetch(workerUrl, { method: "HEAD" });
  const contentType = response.headers.get("content-type");

  const isJavascript = contentType?.includes("javascript");
  const isHtml = contentType?.includes("html");

  if (isHtml) {
    throw new Error(
      oneLineTrim`${workerUrl} resolved to a resource with the content type ${contentType}.
      This is likely an issue with the server configuration redirecting to an index.html file.
      Check that your resources are properly hosted`,
    );
  }

  if (!isJavascript) {
    throw new Error(`Worker file is not a JavaScript file: ${contentType}`);
  }

  if (!response.ok) {
    throw new Error(`Worker file not found or inaccessible: ${response.status} ${response.statusText}`);
  }
};

/**
 * Base interface for a scanning session. All SDK scanning sessions must implement this interface to work with the proxy
 * worker.
 */
export interface BaseScanningSession {
  /**
   * Processes an image frame and returns a result.
   *
   * @param image - The image data to process
   * @returns The processing result (type varies by SDK)
   */
  process: (image: ImageData) => unknown;
}

/**
 * Base interface for an SDK worker proxy. All SDK worker proxies must implement this interface to work with the
 * auto-transfer wrapper.
 *
 * Note: The return type can be sync or async (Promise) because Comlink wraps synchronous methods as async when accessed
 * remotely.
 */
export interface BaseSdkWorkerProxy {
  /**
   * Creates a new scanning session.
   *
   * @param args - Session configuration arguments (varies by SDK)
   * @returns A scanning session (sync or Promise-wrapped)
   */
  createScanningSession: (...args: never[]) => BaseScanningSession | Promise<BaseScanningSession>;
}

/** Extracts the session type from an SDK worker proxy type. Unwraps Promise if present. */
type ExtractSession<T extends BaseSdkWorkerProxy> = Awaited<ReturnType<T["createScanningSession"]>>;

/** Must exceed the 5 second grace period workers allow for in-flight pings during `terminate()`. */
const GRACEFUL_TERMINATE_TIMEOUT_MS = 6000;

/**
 * Lets the worker shut down its Wasm runtime and flush pings, then terminates it even if it is unresponsive or its
 * proxy has been released.
 */
async function terminateWorker(worker: Worker, proxyWorker: object) {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const terminateRemote = Reflect.get(proxyWorker, "terminate") as () => Promise<void>;

    await Promise.race([
      terminateRemote(),
      new Promise((resolve) => {
        timeoutId = setTimeout(resolve, GRACEFUL_TERMINATE_TIMEOUT_MS);
      }),
    ]);
  } catch {
    // Fall through to the hard termination.
  } finally {
    clearTimeout(timeoutId);
    worker.terminate();
  }
}

/**
 * Creates a Comlink-proxied Web Worker (generic) with automatic ImageData buffer transfer.
 *
 * This function wraps the worker proxy to automatically transfer ImageData buffers when calling `session.process()`,
 * eliminating ~8MB copy per frame during scanning.
 *
 * The wrapper intercepts `createScanningSession` and wraps the returned session to auto-transfer ImageData buffers when
 * `process()` is called. This pattern is common across all Microblink SDKs.
 *
 * Calling `terminate()` on the returned proxy lets the worker shut down gracefully, then always terminates the Web
 * Worker. Pending calls, including those on scanning sessions, reject if the worker reports an uncaught error.
 *
 * @param resourcesLocation - Where the "resources" directory is placed.
 * @param workerScriptName - The worker script filename.
 * @returns A promise that resolves with a Comlink-proxied instance of the Web Worker.
 */
export async function createProxyWorker<T extends BaseSdkWorkerProxy>(
  resourcesLocation: string,
  workerScriptName: string,
): Promise<Remote<T>> {
  const workerUrl = await getCrossOriginWorkerURL(
    new URL(`resources/${workerScriptName}`, resourcesLocation).toString(),
  );

  // Only validate HTTP URLs, skip data: and blob: URLs
  if (needsHttpValidation(workerUrl)) {
    await validateHttpWorkerFile(workerUrl);
  }

  const worker = new Worker(workerUrl, {
    type: "module",
  });

  const proxyWorker = wrap<T>(worker);

  // The `onerror` handler releases the proxy, which drops pending Comlink calls without settling them, so each pending
  // call, including those on nested proxies such as scanning sessions, watches for a crash until it settles.
  const rejectOnWorkerError = <R>(call: R) =>
    new Promise<Awaited<R>>((resolve, reject) => {
      // Script load failures dispatch a plain `Event` without `message` or `error`.
      const onError = (event: ErrorEvent) =>
        reject(new Error(event.message || "Uncaught worker error", { cause: event.error as unknown }));

      worker.addEventListener("error", onError, { once: true });
      Promise.resolve(call)
        .finally(() => worker.removeEventListener("error", onError))
        .then(resolve, reject);
    });

  const rejectCallsOnWorkerError = (value: unknown) =>
    typeof value === "function"
      ? new Proxy(value, {
          apply: (method, thisArg, args) => rejectOnWorkerError(Reflect.apply(method, thisArg, args)),
        })
      : value;

  worker.onerror = (e) => {
    console.error("Worker error:", e);
    proxyWorker[releaseProxy]();
  };

  // Wrap the proxy to automatically transfer ImageData buffers
  // This is a generic pattern used across all Microblink SDKs
  const wrappedProxyWorker = new Proxy(proxyWorker, {
    get(target, prop, receiver) {
      if (prop === "terminate") {
        return () => terminateWorker(worker, target);
      }

      if (prop === "createScanningSession") {
        return async (...args: Parameters<T["createScanningSession"]>): Promise<ExtractSession<T>> => {
          const proxiedArgs = args.map(proxyObjectWithFunctionProperties) as Parameters<T["createScanningSession"]>;
          const session = (await rejectOnWorkerError(
            target.createScanningSession(...proxiedArgs),
          )) as ExtractSession<T>;

          // Wrap the session to auto-transfer on process()
          // Type assertion needed because Proxy returns `any` for generic targets
          const wrappedSession = new Proxy(session, {
            get(sessionTarget, sessionProp, sessionReceiver): unknown {
              if (sessionProp === "process") {
                return (imageData: ImageData) => {
                  // Workaround for https://issues.chromium.org/issues/379999322
                  const imageDataLike = {
                    data: imageData.data,
                    width: imageData.width,
                    height: imageData.height,
                    colorSpace: imageData.colorSpace ?? "srgb",
                  } satisfies ImageData;

                  let transferredImageData: ImageData;

                  try {
                    transferredImageData = transfer(imageDataLike, [imageData.data.buffer]);
                  } catch (error) {
                    throw createFrameTransferError("Failed to transfer frame to worker", error);
                  }

                  return rejectOnWorkerError((sessionTarget as BaseScanningSession).process(transferredImageData));
                };
              }
              const value: unknown = Reflect.get(sessionTarget, sessionProp, sessionReceiver);

              return typeof sessionProp === "string" ? rejectCallsOnWorkerError(value) : value;
            },
          });
          // oxlint-disable-next-line typescript/no-unsafe-return
          return wrappedSession;
        };
      }

      const value: unknown = Reflect.get(target, prop, receiver);

      return typeof prop === "string" ? rejectCallsOnWorkerError(value) : value;
    },
  });

  return wrappedProxyWorker;
}

/**
 * Represents a remote worker instance.
 *
 * This type is the return type of the createProxyWorker function, which creates a Comlink-proxied Web Worker. It
 * simplifies the type to remove unnecessary complexity.
 */
export type RemoteWorker<T extends BaseSdkWorkerProxy> = ReturnType<typeof createProxyWorker<T>>;
