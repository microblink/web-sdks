/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { BlinkIdVerifySessionSettings, DeviceInfo, RemoteScanningSession } from "@microblink/blinkid-verify-core";
import type { CameraManager } from "@microblink/camera-manager/core";
import {
  createFakeCameraHarness,
  createFakeScanningSession,
  enableRafAwareFakeTimers,
  setupDestroyableTeardown,
  type FakeCameraManagerState,
} from "@microblink/test-utils";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { acceptRequireConsent, BlinkIdVerifyUxManager } from "./BlinkIdVerifyUxManager";
import type { BlinkIdVerifyUxManagerOptions } from "./createBlinkIdVerifyUxManager";

vi.mock("@microblink/ux-common/deviceOrientationAnalytics", () => ({
  subscribeToDeviceOrientation: vi.fn(() => () => undefined),
}));

const trackManager = setupDestroyableTeardown<BlinkIdVerifyUxManager>();

const deviceInfo = { userAgent: "test" } as DeviceInfo;

const defaultSessionSettings: BlinkIdVerifySessionSettings = {};

type CameraSource = FakeCameraManagerState["selectedCamera"];

const createCamera = (track: MediaStreamTrack | undefined): CameraSource =>
  ({
    getVideoTrack: () => track,
  }) as CameraSource;

const createSession = () => {
  const setCameraSource =
    vi.fn<(videoElement: HTMLVideoElement | undefined, track: MediaStreamTrack | undefined) => void>();

  return {
    setCameraSource,
    scanningSession: createFakeScanningSession({
      extra: { setCameraSource },
    }),
  };
};

const createManager = (
  sessionSettings: BlinkIdVerifySessionSettings = defaultSessionSettings,
  initialState?: Partial<FakeCameraManagerState>,
  consentUxConfig: BlinkIdVerifyUxManagerOptions["consentUxConfig"] = { consentMode: "NoConsentUI" },
) => {
  const { scanningSession, setCameraSource } = createSession();
  const cameraHarness = createFakeCameraHarness({ initialState });
  const manager = trackManager(
    new BlinkIdVerifyUxManager(
      cameraHarness.cameraManager as unknown as CameraManager,
      scanningSession as unknown as RemoteScanningSession,
      { consentUxConfig },
      defaultSessionSettings,
      false,
      false,
      deviceInfo,
    ),
  );

  manager.setTimeoutDuration(null);

  return { cameraHarness, manager, setCameraSource };
};

describe("BlinkIdVerifyUxManager camera source", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enableRafAwareFakeTimers();
  });

  test("supplies the active camera for video capture and follows camera changes", () => {
    const videoElement = document.createElement("video");
    const firstTrack = {} as MediaStreamTrack;
    const nextTrack = {} as MediaStreamTrack;
    const { cameraHarness, setCameraSource } = createManager();

    expect(setCameraSource).not.toHaveBeenCalled();

    cameraHarness.emitCameraState({
      videoElement,
      selectedCamera: createCamera(firstTrack),
    });
    cameraHarness.emitPlaybackState("capturing");

    expect(setCameraSource).toHaveBeenCalledExactlyOnceWith(videoElement, firstTrack);

    cameraHarness.emitCameraState({
      selectedCamera: createCamera(nextTrack),
    });

    expect(setCameraSource).toHaveBeenLastCalledWith(videoElement, nextTrack);
    expect(setCameraSource).toHaveBeenCalledTimes(2);

    cameraHarness.emitCameraState({
      selectedCamera: createCamera(undefined),
    });
    cameraHarness.emitPlaybackState("playback");

    expect(setCameraSource).toHaveBeenLastCalledWith(undefined, undefined);
    expect(setCameraSource).toHaveBeenCalledTimes(3);
  });

  test("supplies a camera that is already active when capture starts", () => {
    const videoElement = document.createElement("video");
    const track = {} as MediaStreamTrack;
    const { setCameraSource } = createManager(defaultSessionSettings, {
      playbackState: "capturing",
      videoElement,
      selectedCamera: createCamera(track),
    });

    expect(setCameraSource).toHaveBeenCalledExactlyOnceWith(videoElement, track);
  });

  test("supplies the camera when capture starts with the scan timeout disabled", () => {
    const videoElement = document.createElement("video");
    const track = {} as MediaStreamTrack;
    let streamTrack: MediaStreamTrack | undefined;
    const { cameraHarness, manager, setCameraSource } = createManager(defaultSessionSettings, {
      videoElement,
      selectedCamera: { getVideoTrack: () => streamTrack } as CameraSource,
    });

    expect(manager.getTimeoutDuration()).toBeNull();

    streamTrack = track;
    cameraHarness.emitPlaybackState("capturing");

    expect(setCameraSource).toHaveBeenCalledExactlyOnceWith(videoElement, track);
  });

  test("withholds the live camera until RequireConsent is accepted", () => {
    const videoElement = document.createElement("video");
    const track = {} as MediaStreamTrack;
    const { cameraHarness, manager, setCameraSource } = createManager(
      defaultSessionSettings,
      { playbackState: "capturing", videoElement, selectedCamera: createCamera(track) },
      { consentMode: "RequireConsent", consent: { userId: "user", durationDays: 30 } },
    );

    cameraHarness.emitCameraState({ selectedCamera: createCamera(track) });

    expect(setCameraSource).not.toHaveBeenCalled();

    acceptRequireConsent(manager, { userId: "user", durationDays: 30 });

    expect(setCameraSource).toHaveBeenCalledExactlyOnceWith(videoElement, track);
  });

  test("clears the camera source when the manager is destroyed", () => {
    const videoElement = document.createElement("video");
    const track = {} as MediaStreamTrack;
    const { manager, setCameraSource } = createManager(defaultSessionSettings, {
      videoElement,
      selectedCamera: createCamera(track),
    });

    manager.destroy();

    expect(setCameraSource).toHaveBeenLastCalledWith(undefined, undefined);
    expect(setCameraSource).toHaveBeenCalledTimes(2);
  });
});
