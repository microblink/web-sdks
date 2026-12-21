/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { DownloadProgress } from "@microblink/worker-common/downloadResourceBuffer";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BlinkIdInitializationProgress } from "./BlinkIdInitializationProgress";
import type { BlinkIdOtaResource } from "./otaResources";

const finishedProgress = (contentLength: number): DownloadProgress => ({
  loaded: contentLength,
  contentLength,
  progress: 100,
  finished: true,
});

const modelPack = { size: 150 };

const createResource = (contentLength: number): BlinkIdOtaResource => ({
  filename: "template-database.zzip",
  version: "1.0.0",
  url: "template-database.zzip",
  contentLength,
});

describe("BlinkIdInitializationProgress", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const mockClock = () => {
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => {
      now += 40;
      return now;
    });
  };

  const modelProgress = (loaded: number, finished = false): DownloadProgress => ({
    loaded,
    contentLength: 100,
    progress: loaded,
    finished,
  });

  it("uses hosted OTA sizes until response content lengths replace them", () => {
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => {
      now += 40;
      return now;
    });

    const events: DownloadProgress[] = [];
    const tracker = new BlinkIdInitializationProgress((progress) => events.push(progress), undefined);
    tracker.setSelectedOtaResources([
      createResource(80),
      { filename: "knowledge-database.zzip", version: "1.0.0", url: "knowledge-database.zzip", contentLength: 720 },
    ]);

    tracker.updateWasm(finishedProgress(200), true);
    expect(events.at(-1)).toEqual({
      loaded: 200,
      contentLength: 1_000,
      progress: 20,
      finished: false,
    });

    tracker.updateOta("knowledge-database.zzip", {
      loaded: 0,
      contentLength: 900,
      progress: 0,
      finished: false,
    });
    expect(events.at(-1)).toEqual({
      loaded: 200,
      contentLength: 1_180,
      progress: 20,
      finished: false,
    });
  });

  it("aggregates wasm and OTA bytes while both downloads are in flight", () => {
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => {
      now += 40;
      return now;
    });

    const events: DownloadProgress[] = [];
    const tracker = new BlinkIdInitializationProgress((progress) => events.push(progress), undefined);
    tracker.setSelectedOtaResources([createResource(100)]);

    tracker.updateWasm({ loaded: 50, contentLength: 200, progress: 25, finished: false }, true);
    tracker.updateOta("template-database.zzip", {
      loaded: 40,
      contentLength: 100,
      progress: 40,
      finished: false,
    });

    expect(events.at(-1)).toEqual({
      loaded: 90,
      contentLength: 300,
      progress: 30,
      finished: false,
    });
  });

  it("resets attempt bytes when a failed provider download falls back to the hosted resource", () => {
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => {
      now += 40;
      return now;
    });

    const events: DownloadProgress[] = [];
    const tracker = new BlinkIdInitializationProgress((progress) => events.push(progress), undefined);
    tracker.setSelectedOtaResources([createResource(100)]);

    tracker.updateWasm(finishedProgress(200), true);
    tracker.updateOta("template-database.zzip", {
      loaded: 60,
      contentLength: 100,
      progress: 60,
      finished: false,
    });
    tracker.updateOta("template-database.zzip", {
      loaded: 0,
      contentLength: 80,
      progress: 0,
      finished: false,
    });

    expect(events.at(-1)).toEqual({
      loaded: 200,
      contentLength: 280,
      progress: 87,
      finished: false,
    });
  });

  it("includes the pack size in the initial total", () => {
    mockClock();
    const events: DownloadProgress[] = [];
    const tracker = new BlinkIdInitializationProgress((progress) => events.push(progress), modelPack);

    tracker.updateWasm({ loaded: 0, contentLength: 40, progress: 0, finished: false });
    expect(events.at(-1)?.contentLength).toBe(190);

    tracker.setSelectedOtaResources([{ ...createResource(10), filename: "o" }]);
    expect(events.at(-1)?.contentLength).toBe(200);
  });

  it("keeps progress monotonic when OTA resources are added late", () => {
    mockClock();
    const events: DownloadProgress[] = [];
    const tracker = new BlinkIdInitializationProgress((progress) => events.push(progress), modelPack);

    tracker.updateWasm(finishedProgress(150));
    tracker.updateModel({ loaded: 125, contentLength: 150, progress: 83, finished: false });
    const before = events.at(-1)!.progress;
    expect(before).toBe(92);

    tracker.setSelectedOtaResources([createResource(500)]);
    expect(events.at(-1)!.progress).toBeGreaterThanOrEqual(before);
  });

  it("reports the pack's progress", () => {
    mockClock();
    const events: DownloadProgress[] = [];
    const tracker = new BlinkIdInitializationProgress((progress) => events.push(progress), { size: 200 });

    tracker.updateModel({ loaded: 100, contentLength: 200, progress: 50, finished: false });

    expect(events.at(-1)).toEqual({ loaded: 100, contentLength: 200, progress: 50, finished: false });
  });

  it("keeps progress monotonic when a model restarts", () => {
    mockClock();
    const events: DownloadProgress[] = [];
    const tracker = new BlinkIdInitializationProgress((progress) => events.push(progress), { size: 100 });

    tracker.updateModel(modelProgress(80));
    tracker.updateModel(modelProgress(0));

    expect(events.map((event) => event.progress)).toEqual([80, 80]);

    tracker.updateModel(modelProgress(100, true));
    expect(events.at(-1)!.progress).toBe(99);

    tracker.complete();
    expect(events.at(-1)).toMatchObject({ progress: 100, finished: true });
  });

  it("ignores model progress without a pack", () => {
    mockClock();
    const callback = vi.fn();
    const tracker = new BlinkIdInitializationProgress(callback, undefined);

    tracker.updateModel(modelProgress(100, true));

    expect(callback).not.toHaveBeenCalled();
  });
});
