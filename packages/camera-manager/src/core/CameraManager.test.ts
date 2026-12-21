/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { enableFakeTimers } from "@microblink/test-utils";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { createMockInputDeviceInfo } from "../media-mock/createInputDeviceInfo";
import { VideoResolutionName } from "./Camera";
import { nativeCaptureHooks, type CameraCaptureHooks } from "./CameraCaptureHooks";
import { CameraManager, defaultCameraManagerOptions } from "./CameraManager";
import { cameraManagerStore as store, resetCameraManagerStore } from "./cameraManagerStore";
import { isBufferDetached } from "./VideoFrameProcessor";

const { getImageDataMock } = vi.hoisted(() => ({
  getImageDataMock: vi.fn(),
}));

// Mock VideoFrameProcessor
vi.mock("./VideoFrameProcessor", () => ({
  VideoFrameProcessor: vi.fn(
    class VideoFrameProcessorMock {
      getImageData = getImageDataMock;
      reattachArrayBuffer = vi.fn();
      getCurrentImageData = vi.fn();
      setCaptureHooks = vi.fn();
    },
  ),
  isBufferDetached: vi.fn().mockReturnValue(false),
}));

function createHooks() {
  return {
    ...nativeCaptureHooks,
    getUserMedia: vi.fn<CameraCaptureHooks["getUserMedia"]>((devices, constraints) =>
      devices.getUserMedia(constraints),
    ),
  };
}

describe("CameraManager - Camera Devices", () => {
  beforeEach(() => {
    vi.spyOn(navigator.mediaDevices, "getUserMedia").mockResolvedValue(new MediaStream());
    vi.spyOn(navigator.mediaDevices, "enumerateDevices").mockResolvedValue([
      createMockInputDeviceInfo({ label: "FaceTime HD Camera" }),
      createMockInputDeviceInfo({ label: "Apple Desk View Camera" }),
      createMockInputDeviceInfo({ label: "DESK VIEW" }),
    ]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetCameraManagerStore();
  });

  test("shares name patterns across managers without filtering the cached device list", async () => {
    const firstManager = new CameraManager();
    const secondManager = new CameraManager();
    const allNames = ["FaceTime HD Camera", "Apple Desk View Camera", "DESK VIEW"];

    expect((await firstManager.getCameraDevices()).map((camera) => camera.name)).toEqual(["FaceTime HD Camera"]);

    secondManager.setExcludedCameraNamePatterns(["", "FACETIME", "apple desk"]);

    expect((await firstManager.getCameraDevices()).map((camera) => camera.name)).toEqual(["DESK VIEW"]);
    expect((await secondManager.getCameraDevices()).map((camera) => camera.name)).toEqual(["DESK VIEW"]);
    expect(store.getState().cameras.map((camera) => camera.name)).toEqual(allNames);

    firstManager.setExcludedCameraNamePatterns([]);

    expect((await secondManager.getCameraDevices()).map((camera) => camera.name)).toEqual(allNames);
  });

  describe.each([
    { setting: "not set", demoted: undefined, selected: "FaceTime HD Camera" },
    { setting: "true", demoted: true, selected: "FaceTime HD Camera" },
    { setting: "false", demoted: false, selected: "OBS Virtual Camera" },
    { setting: "a custom list", demoted: ["facetime"], selected: "OBS Virtual Camera" },
  ])("auto-selection when demoted cameras are $setting", ({ demoted, selected }) => {
    test(`selects ${selected} and keeps all cameras in the list`, async () => {
      vi.spyOn(navigator.mediaDevices, "enumerateDevices").mockResolvedValue([
        createMockInputDeviceInfo({ label: "FaceTime HD Camera" }),
        createMockInputDeviceInfo({ label: "OBS Virtual Camera" }),
      ]);
      const stream = new MediaStream();
      const track = {
        getCapabilities: () => ({ width: { min: 320, max: 1920 }, height: { min: 240, max: 1080 } }),
        getSettings: () => ({ width: 1920, height: 1080 }),
      } as unknown as MediaStreamTrack;
      vi.spyOn(stream, "getVideoTracks").mockReturnValue([track]);
      vi.spyOn(navigator.mediaDevices, "getUserMedia").mockResolvedValue(stream);
      const manager = new CameraManager();
      const videoElement = document.createElement("video");
      document.body.append(videoElement);
      store.setState({ videoElement });

      if (demoted !== undefined) {
        manager.setDemotedCameraNamePatterns(demoted);
      }

      await manager.startCameraStream({ autoplay: false, preferredFacing: "front" });

      expect(manager.selectedCamera?.name).toBe(selected);
      expect((await manager.getCameraDevices()).map((camera) => camera.name)).toEqual([
        "FaceTime HD Camera",
        "OBS Virtual Camera",
      ]);

      videoElement.remove();
    });
  });

  test("uses the browser again after a reset", async () => {
    const hooks = createHooks();
    const browserGetUserMedia = vi.spyOn(navigator.mediaDevices, "getUserMedia").mockResolvedValue(new MediaStream());
    const manager = new CameraManager();

    await manager.setCaptureHooks(hooks);
    manager.reset();
    await manager.refreshCameraDevices();

    expect(hooks.getUserMedia).not.toHaveBeenCalled();
    expect(browserGetUserMedia).toHaveBeenCalled();
  });

  test("applies hooks to cameras discovered before installation", async () => {
    const hooks = createHooks();
    const manager = new CameraManager();
    const [camera] = await manager.getCameraDevices();

    hooks.getUserMedia.mockRejectedValue(new Error("hooked"));
    await manager.setCaptureHooks(hooks);

    await expect(camera.startStream("1080p")).rejects.toThrow();

    expect(hooks.getUserMedia).toHaveBeenCalled();
  });

  test.each([
    { playbackState: "idle", resumes: "startCameraStream" },
    { playbackState: "playback", resumes: "startPlayback" },
    { playbackState: "capturing", resumes: "startFrameCapture" },
  ] as const)(
    "reacquires an active $playbackState stream through new hooks and resumes its state",
    async ({ playbackState, resumes }) => {
      const manager = new CameraManager();
      const stopStream = vi.fn();
      const startCameraStream = vi.spyOn(manager, "startCameraStream").mockResolvedValue();
      const startPlayback = vi.spyOn(manager, "startPlayback").mockResolvedValue();
      const startFrameCapture = vi.spyOn(manager, "startFrameCapture").mockResolvedValue();

      const selectedCamera = { activeStream: new MediaStream(), stopStream, setCaptureHooks: vi.fn() };

      store.setState({ playbackState, selectedCamera: selectedCamera as never });

      await manager.setCaptureHooks(createHooks());

      expect(stopStream).toHaveBeenCalledOnce();
      expect(startCameraStream).toHaveBeenCalledTimes(resumes === "startCameraStream" ? 1 : 0);
      expect(startPlayback).toHaveBeenCalledTimes(resumes === "startPlayback" ? 1 : 0);
      expect(startFrameCapture).toHaveBeenCalledTimes(resumes === "startFrameCapture" ? 1 : 0);
    },
  );

  test("applies hooks to a selected camera that a device refresh removed from the camera list", async () => {
    const manager = new CameraManager();
    const hooks = createHooks();
    const selectedCamera = { setCaptureHooks: vi.fn() };

    store.setState({ cameras: [], selectedCamera: selectedCamera as never });

    await manager.setCaptureHooks(hooks);

    expect(selectedCamera.setCaptureHooks).toHaveBeenCalledWith(hooks);
  });
});

describe("CameraManager - Default Resolution", () => {
  let cameraManager: CameraManager;

  beforeEach(() => {
    vi.clearAllMocks();
    cameraManager = new CameraManager();
  });

  test("should have default resolution of 1080p", () => {
    expect(cameraManager.resolution).toBe("1080p");
  });

  test("should be able to set resolution", async () => {
    await cameraManager.setResolution("4k");
    expect(cameraManager.resolution).toBe("4k");

    await cameraManager.setResolution("720p");
    expect(cameraManager.resolution).toBe("720p");
  });

  test("should validate that default options include mirrorFrontCameras", () => {
    expect(defaultCameraManagerOptions.mirrorFrontCameras).toBe(true);
  });

  test("should create CameraManager with custom options", () => {
    const customManager = new CameraManager({ mirrorFrontCameras: false });
    expect(customManager.resolution).toBe("1080p"); // Default resolution should still apply
  });

  test("should maintain resolution property getter", () => {
    const manager = new CameraManager();
    expect(manager.resolution).toBe("1080p");

    // Resolution should be read-only from outside (only settable via setResolution method)
    expect(typeof manager.resolution).toBe("string");
  });
});

describe("CameraManager - Resolution Settings", () => {
  let cameraManager: CameraManager;

  beforeEach(() => {
    vi.clearAllMocks();
    cameraManager = new CameraManager();
  });

  test("should handle resolution changes for all valid values", async () => {
    const validResolutions: VideoResolutionName[] = ["720p", "1080p", "4k"];

    for (const resolution of validResolutions) {
      await cameraManager.setResolution(resolution);
      expect(cameraManager.resolution).toBe(resolution);
    }
  });

  test("should set resolution passed in constructor options", () => {
    const manager1 = new CameraManager({ preferredResolution: "720p" });
    const manager2 = new CameraManager({ preferredResolution: "1080p" });
    const manager3 = new CameraManager({ preferredResolution: "4k" });

    expect(manager1.resolution).toBe("720p");
    expect(manager2.resolution).toBe("1080p");
    expect(manager3.resolution).toBe("4k");
  });

  test("should start with 1080p as default even after construction", () => {
    const manager1 = new CameraManager();
    const manager2 = new CameraManager({});
    const manager3 = new CameraManager({ mirrorFrontCameras: false });

    expect(manager1.resolution).toBe("1080p");
    expect(manager2.resolution).toBe("1080p");
    expect(manager3.resolution).toBe("1080p");
  });

  test("should handle setResolution method existence and basic functionality", async () => {
    expect(typeof cameraManager.setResolution).toBe("function");

    // Should not throw when setting valid resolutions
    await expect(cameraManager.setResolution("720p")).resolves.not.toThrow();
    await expect(cameraManager.setResolution("1080p")).resolves.not.toThrow();
    await expect(cameraManager.setResolution("4k")).resolves.not.toThrow();
  });

  test("should preserve resolution state across multiple sets", async () => {
    // Initial state
    expect(cameraManager.resolution).toBe("1080p");

    // Change to 4k
    await cameraManager.setResolution("4k");
    expect(cameraManager.resolution).toBe("4k");

    // Change to 720p
    await cameraManager.setResolution("720p");
    expect(cameraManager.resolution).toBe("720p");

    // Change back to 1080p
    await cameraManager.setResolution("1080p");
    expect(cameraManager.resolution).toBe("1080p");
  });
});

describe("CameraManager - Visibility Guards", () => {
  let cameraManager: CameraManager;

  beforeEach(() => {
    vi.clearAllMocks();
    resetCameraManagerStore();
    cameraManager = new CameraManager();
  });

  test("should not start camera stream while document is hidden", async () => {
    const startStreamSpy = vi.fn();
    const videoElement = document.createElement("video");

    store.setState({
      videoElement,
      selectedCamera: {
        startStream: startStreamSpy,
      } as never,
    });

    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");

    await cameraManager.startCameraStream();

    expect(startStreamSpy).not.toHaveBeenCalled();
    expect(store.getState().playbackState).toBe("idle");
  });

  test("should not transition to capturing while document is hidden", async () => {
    const startStreamSpy = vi.fn();
    const playSpy = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const videoElement = document.createElement("video");

    store.setState({
      videoElement,
      selectedCamera: {
        startStream: startStreamSpy,
        facingMode: "back",
      } as never,
    });

    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");

    await cameraManager.startFrameCapture();

    expect(startStreamSpy).not.toHaveBeenCalled();
    expect(playSpy).not.toHaveBeenCalled();
    expect(store.getState().playbackState).toBe("idle");
  });

  test("should resume queued playback when tab becomes visible again", async () => {
    enableFakeTimers();

    const stream = new MediaStream();
    const camera = {
      activeStream: undefined as MediaStream | undefined,
      facingMode: "back",
      stopStream: vi.fn(),
      startStream: vi.fn(() => {
        camera.activeStream = stream;
        return stream;
      }),
    };
    const playSpy = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const videoElement = document.createElement("video");
    document.body.appendChild(videoElement);
    cameraManager.initVideoElement(videoElement);

    store.setState({
      selectedCamera: camera as never,
    });

    let visibilityState: DocumentVisibilityState = "hidden";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibilityState);

    window.setTimeout(() => {
      void cameraManager.startPlayback();
    }, 3000);

    vi.advanceTimersByTime(3000);
    await Promise.resolve();

    expect(camera.startStream).not.toHaveBeenCalled();
    expect(playSpy).not.toHaveBeenCalled();
    expect(store.getState().playbackState).toBe("idle");

    visibilityState = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
    await Promise.resolve();
    await Promise.resolve();

    expect(camera.startStream).toHaveBeenCalledTimes(1);
    expect(playSpy).toHaveBeenCalled();
    expect(store.getState().playbackState).toBe("playback");

    videoElement.remove();
    vi.useRealTimers();
  });
});

describe("CameraManager - Headless Frame Capture", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetCameraManagerStore();
  });

  test("captures the full video frame when no extraction area is set", async () => {
    const cameraManager = new CameraManager();
    const capturedFrame = new ImageData(2, 3);
    const frameCaptureCallback = vi.fn();
    const videoElement = document.createElement("video");
    let queuedFrameCallback: Parameters<HTMLVideoElement["requestVideoFrameCallback"]>[0] | undefined;

    document.body.appendChild(videoElement);
    cameraManager.initVideoElement(videoElement);

    getImageDataMock.mockReturnValue(capturedFrame);

    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(videoElement, "requestVideoFrameCallback").mockImplementation((callback) => {
      queuedFrameCallback = callback;
      return 1;
    });
    vi.spyOn(videoElement, "cancelVideoFrameCallback").mockImplementation(() => undefined);

    store.setState({
      selectedCamera: {
        activeStream: new MediaStream(),
        facingMode: "back",
        stopStream: vi.fn(),
      } as never,
    });
    cameraManager.addFrameCaptureCallback(frameCaptureCallback);

    await cameraManager.startFrameCapture();
    queuedFrameCallback?.(performance.now(), {} as VideoFrameCallbackMetadata);

    await vi.waitFor(() => {
      expect(frameCaptureCallback).toHaveBeenCalledWith(capturedFrame);
    });
    expect(cameraManager.extractionArea).toBeUndefined();
    expect(getImageDataMock).toHaveBeenCalledWith(videoElement, undefined);

    cameraManager.stopFrameCapture();
    videoElement.remove();
  });

  test("extracts a fresh frame through hooks after a callback detaches the buffer", async () => {
    const cameraManager = new CameraManager();
    const firstFrame = new ImageData(2, 2);
    const secondFrame = new ImageData(2, 2);
    const firstCallback = vi.fn().mockResolvedValue(new ArrayBuffer(16));
    const secondCallback = vi.fn();
    const videoElement = document.createElement("video");
    let queuedFrameCallback: Parameters<HTMLVideoElement["requestVideoFrameCallback"]>[0] | undefined;

    document.body.appendChild(videoElement);
    cameraManager.initVideoElement(videoElement);
    await cameraManager.setCaptureHooks(createHooks());

    getImageDataMock.mockReturnValueOnce(firstFrame).mockReturnValueOnce(secondFrame);
    vi.mocked(isBufferDetached).mockReturnValueOnce(false).mockReturnValueOnce(true);

    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(videoElement, "requestVideoFrameCallback").mockImplementation((callback) => {
      queuedFrameCallback = callback;
      return 1;
    });
    vi.spyOn(videoElement, "cancelVideoFrameCallback").mockImplementation(() => undefined);

    store.setState({
      selectedCamera: {
        activeStream: new MediaStream(),
        facingMode: "back",
        stopStream: vi.fn(),
      } as never,
    });
    cameraManager.addFrameCaptureCallback(firstCallback);
    cameraManager.addFrameCaptureCallback(secondCallback);

    await cameraManager.startFrameCapture();
    queuedFrameCallback?.(performance.now(), {} as VideoFrameCallbackMetadata);

    await vi.waitFor(() => {
      expect(secondCallback).toHaveBeenCalledWith(secondFrame);
    });

    expect(firstCallback).toHaveBeenCalledWith(firstFrame);

    cameraManager.stopFrameCapture();
    videoElement.remove();
  });
});
