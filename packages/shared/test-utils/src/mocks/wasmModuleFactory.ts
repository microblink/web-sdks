/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

/**
 * This is a runtime default factory for the WASM module. It is used when `getCrossOriginWorkerURL` is stubbed to return
 * this module's URL.
 */
import type { WasmModule } from "@microblink/wasm-common";
import { vi } from "vitest";

// SDKs may declare their own `initializeSdk` arguments, as BlinkID does.
type MockWasmModule = Omit<WasmModule<never, unknown>, "initializeSdk">;

let wasmModuleMock: MockWasmModule | null = null;
let lastModuleOverrides: Record<string, unknown> | undefined;

export function setWasmModuleMock<T extends MockWasmModule>(module: T | null): void {
  wasmModuleMock = module;
}

export function getLastModuleOverrides() {
  return lastModuleOverrides;
}

export function resetLastModuleOverrides() {
  lastModuleOverrides = undefined;
}

type WasmModuleSpies<T extends MockWasmModule> = {
  [K in keyof T]: ReturnType<typeof vi.fn>;
};

export function createWasmModuleMock<T extends MockWasmModule>(
  overrides?: Partial<T>,
): {
  spies: WasmModuleSpies<T>;
  module: T;
} {
  const spies: WasmModuleSpies<T> = {
    createScanningSession: vi.fn(),
    initializeWithLicenseKey: vi.fn(),
    submitServerPermission: vi.fn(),
    getActiveLicenseTokenInfo: vi.fn(),
    setPingProxyUrl: vi.fn(),
    initializeSdk: vi.fn().mockReturnValue(""),
    getRecognizerVersion: vi.fn().mockReturnValue("1.0.0"),
    terminateSdk: vi.fn(),
    sendPinglets: vi.fn(),
    arePingRequestsInProgress: vi.fn(),
    queuePinglet: vi.fn(),
    isPingEnabled: vi.fn().mockReturnValue(true),
    ...overrides,
  } as WasmModuleSpies<T>;

  return {
    spies,
    module: {
      ...spies,
    },
  } as unknown as {
    spies: WasmModuleSpies<T>;
    module: T;
  };
}

export function getWasmModuleMock(): Promise<MockWasmModule> {
  if (!wasmModuleMock) {
    throw new Error("Mock WASM module not set. Call setWasmModuleMock in test.");
  }
  return Promise.resolve(wasmModuleMock);
}

/**
 * Default runtime factory for dynamic worker imports in tests. Extra arguments are ignored (worker code passes
 * Emscripten module options).
 */
export default function createMockModule(moduleOverrides?: Record<string, unknown>): Promise<MockWasmModule> {
  lastModuleOverrides = moduleOverrides;
  if (!wasmModuleMock) {
    throw new Error("Mock WASM module not set. Call setWasmModuleMock in test.");
  }
  return Promise.resolve(wasmModuleMock);
}
