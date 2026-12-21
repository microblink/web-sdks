/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { BlinkIdVerifySessionSettings, DeviceInfo, RemoteScanningSession } from "@microblink/blinkid-verify-core";
import type { CameraManager } from "@microblink/camera-manager/core";
import {
  createFakeCameraHarness,
  createFakeScanningSession,
  enableRafAwareFakeTimers,
  setupDestroyableTeardown,
} from "@microblink/test-utils";
import { advanceAndFlushUi, flushUiRaf } from "@microblink/test-utils/vitest/timers";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { blinkIdVerifyUiStateMap } from "./blinkid-verify-ui-state";
import { BlinkIdVerifyUxManager, type BlinkIdVerifyProgress } from "./BlinkIdVerifyUxManager";

vi.mock("@microblink/ux-common/deviceOrientationAnalytics", () => ({
  subscribeToDeviceOrientation: vi.fn(() => () => undefined),
}));

const trackManager = setupDestroyableTeardown<BlinkIdVerifyUxManager>();

const sessionSettings: BlinkIdVerifySessionSettings = {};

const deviceInfo = { userAgent: "test" } as DeviceInfo;

const createManager = () => {
  const cameraHarness = createFakeCameraHarness();
  const scanningSession = createFakeScanningSession();
  const manager = trackManager(
    new BlinkIdVerifyUxManager(
      cameraHarness.cameraManager as unknown as CameraManager,
      scanningSession as unknown as RemoteScanningSession,
      { consentUxConfig: { consentMode: "NoConsentUI" } },
      sessionSettings,
      false,
      false,
      deviceInfo,
    ),
  );

  return { cameraHarness, manager };
};

describe("BlinkIdVerifyUxManager progress", () => {
  beforeEach(() => {
    enableRafAwareFakeTimers();
  });

  test("reports idle, running, and cleared scanning-session timeout snapshots", async () => {
    const { cameraHarness, manager } = createManager();
    let latestProgress: BlinkIdVerifyProgress | undefined;
    manager.addOnProgressCallback((progress) => {
      latestProgress = progress;
    });

    await flushUiRaf();

    expect(latestProgress).toEqual({
      uiStateKey: "INTRO_FRONT_PAGE",
      scan: {
        configuredMs: 10_000,
        remainingMs: 10_000,
        status: "idle",
      },
      barcodeOnly: {
        configuredMs: 3_000,
        remainingMs: 3_000,
        status: "idle",
      },
      playbackState: "idle",
      mappedUiStateKey: "INTRO_FRONT_PAGE",
    });

    cameraHarness.emitPlaybackState("capturing");
    await flushUiRaf();

    expect(latestProgress?.scan.status).toBe("running");
    expect(latestProgress?.scan.configuredMs).toBe(10_000);
    expect(latestProgress?.scan.remainingMs).toBeLessThan(10_000);
    expect(latestProgress?.scan.remainingMs).toBeGreaterThan(0);
    expect(latestProgress?.playbackState).toBe("capturing");

    cameraHarness.emitPlaybackState("playback");
    await flushUiRaf();

    expect(latestProgress?.scan).toEqual({
      configuredMs: 10_000,
      remainingMs: 10_000,
      status: "idle",
    });
    expect(latestProgress?.playbackState).toBe("playback");

    manager.setTimeoutDuration(null);
    await flushUiRaf();

    expect(latestProgress?.scan).toEqual({
      configuredMs: null,
      remainingMs: null,
      status: "disabled",
    });
  });

  test("reports the barcode-only timeout after FLIP_CARD and stops after cleanup", async () => {
    const { manager } = createManager();
    manager.setTimeoutDuration(null);
    const progressUpdates: BlinkIdVerifyProgress[] = [];
    const removeOnProgress = manager.addOnProgressCallback((progress) => {
      progressUpdates.push(progress);
    });

    manager.feedbackStabilizer.ingest("FLIP_CARD");
    await advanceAndFlushUi(blinkIdVerifyUiStateMap.INTRO_FRONT_PAGE.minDuration + 100);

    const runningProgress = progressUpdates.at(-1);
    expect(runningProgress?.uiStateKey).toBe("FLIP_CARD");
    expect(runningProgress?.barcodeOnly.configuredMs).toBe(3_000);
    expect(runningProgress?.barcodeOnly.status).toBe("running");
    expect(runningProgress?.barcodeOnly.remainingMs).toBeLessThanOrEqual(3_000);
    expect(runningProgress?.barcodeOnly.remainingMs).toBeGreaterThan(0);
    expect(runningProgress?.scan.status).toBe("disabled");

    const runningRemainingMs = runningProgress?.barcodeOnly.remainingMs ?? 0;
    await advanceAndFlushUi(200);

    expect(progressUpdates.at(-1)?.barcodeOnly.remainingMs).toBeLessThan(runningRemainingMs);

    const updateCount = progressUpdates.length;
    removeOnProgress();
    await flushUiRaf();

    expect(progressUpdates).toHaveLength(updateCount);

    manager.addOnProgressCallback((progress) => {
      progressUpdates.push(progress);
    });
    await flushUiRaf();
    manager.reset();
    const countAfterResetRegistration = progressUpdates.length;
    await flushUiRaf();

    expect(progressUpdates).toHaveLength(countAfterResetRegistration);
  });
});
