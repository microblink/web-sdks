/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

export type FrameExtractionOperations = Partial<
  Pick<CanvasRenderingContext2D, "drawImage" | "getImageData"> &
    Pick<WebGL2RenderingContext, "texImage2D" | "readPixels">
>;
/** Camera acquisition and frame extraction operations that Camera Manager runs through the capture lifecycle. */
export type CameraCaptureHooks = {
  getUserMedia(devices: MediaDevices, constraints: MediaStreamConstraints): Promise<MediaStream>;
  getVideoTracks(stream: MediaStream): MediaStreamTrack[];
  setSource(video: HTMLVideoElement, stream: MediaStream | null): void;
  extractFrame(
    context: CanvasRenderingContext2D | WebGL2RenderingContext,
    source: HTMLVideoElement | HTMLCanvasElement | ImageBitmap,
    extract: (operations: FrameExtractionOperations) => ImageData,
  ): ImageData;
};
/** Capture lifecycle of one SDK instance. Only its hooks are visible. */
export type CaptureLifecycle = {
  hooks: CameraCaptureHooks;
};
/**
 * Creates the capture lifecycle for one SDK instance.
 *
 * Create it before page code can replace browser capture methods, then install its hooks in Camera Manager. Pass it to
 * every runtime of the SDK instance. Attempts on one lifecycle must not overlap.
 */
export declare function createCaptureLifecycle(): CaptureLifecycle;
/** Worker scanning session calls that the runtime makes. Calls must run in the order they were made. */
export type CaptureRuntimeTransport<ProcessResult> = {
  process(image: ImageData): Promise<ProcessResult>;
  ingestSignalBatch(batch: Uint8Array<ArrayBuffer>): Promise<unknown>;
  restartSignalIngestion(): Promise<unknown>;
  stopSignalIngestion(): Promise<unknown>;
  reset(): Promise<unknown>;
};
export type CaptureRuntimeOptions<ProcessResult> = {
  captureLifecycle?: CaptureLifecycle;
  transport: CaptureRuntimeTransport<ProcessResult>;
};
/**
 * Browser evidence for one worker scanning session.
 *
 * Failures while collecting evidence never fail a call. Errors of the transport `process` and `reset` calls are
 * returned unchanged.
 */
export type CaptureRuntime<ProcessResult> = {
  /**
   * Attaches the live camera, or detaches it when either argument is `undefined`.
   *
   * Evidence still pending for the previous camera is sent first. A new camera continues the attempt clock.
   */
  setCameraSource(video: HTMLVideoElement | undefined, track: MediaStreamTrack | undefined): void;
  /**
   * Sends the evidence collected for the frame, then the frame.
   *
   * The frame buffer is transferred, not copied, so `image.data` is detached afterwards. The transport returns the
   * buffer with its result.
   *
   * When no collector is running, ingestion is stopped first, so the session reports the document without waiting for
   * evidence and flags the collection as stopped.
   */
  process(image: ImageData): Promise<ProcessResult>;
  /** Sends the last evidence of the attempt. Call it before the session generates its payload. */
  finish(): void;
  /** Stops the attempt, resets the session through the transport and starts a new attempt on the attached camera. */
  reset(): Promise<void>;
  /** Stops collection and the attempt. */
  dispose(): void;
};
/**
 * Creates the runtime for one worker scanning session.
 *
 * Batches are sent before the call that depends on them. Replacing the camera sends the old camera's pending evidence,
 * such as its `ended` or `mute` events, and then restarts ingestion, because the new collector starts a new batch
 * sequence on the same attempt clock.
 */
export declare function createCaptureRuntime<ProcessResult>({
  captureLifecycle,
  transport,
}: CaptureRuntimeOptions<ProcessResult>): CaptureRuntime<ProcessResult>;
