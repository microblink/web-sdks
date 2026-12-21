/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { EmscriptenModule, WasmBindings } from "@microblink/wasm-common";

import { DocumentClassInfo } from "./result";
import { BlinkIdScanningSession, BlinkIdSessionSettingsInput, PartialScanningSettingsInput } from "./session";
import { ScanningSettings } from "./settings";
import { RedactionSettings } from "./settings/RedactionSettings";

/**
 * The BlinkID Wasm module.
 *
 * @ignore
 */
export interface BlinkIdWasmModule extends BlinkIdBindings, EmscriptenModule, MemFSModule {
  getDefaultRedactionSettings: (documentType: DocumentClassInfo) => RedactionSettings;
  getRecognizerVersion: () => string;
  /**
   * Initializes the SDK and loads the resources of the modules the settings enable. Returns `""` on success, or the
   * error description.
   */
  initializeSdk: (userId: string, plannedScanningSettings: PartialScanningSettingsInput | undefined) => string;
}

/**
 * The BlinkID bindings.
 *
 * @ignore
 */
export type BlinkIdBindings = Omit<WasmBindings<BlinkIdSessionSettingsInput, BlinkIdScanningSession>, "initializeSdk">;

export interface MemFSModule {
  FS?: {
    readdir?(path: string): string[];
    stat?(path: string): {
      size: number;
    };
  };
  FS_createPath: (parent: string, path: string, canRead: boolean, canWrite: boolean) => void;
  FS_createDataFile: (
    parent: string,
    name: string,
    data: Uint8Array,
    canRead: boolean,
    canWrite: boolean,
    canOwn?: boolean,
  ) => void;
  FS_readFile: (path: string) => Uint8Array;
  FS_unlink: (path: string) => void;
}
