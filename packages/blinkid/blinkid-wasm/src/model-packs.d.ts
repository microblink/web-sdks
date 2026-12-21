/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import type { BlinkIdModuleSelection } from "./moduleSets";

export type BlinkIdModelPack = {
  /** `<first 16 hex chars of sha256>.data`, e.g. `6c1b24b6f4520a3e.data`; `files` says which models it holds. */
  filename: string;
  size: number;
  /** In pack order; offsets are byte offsets into the pack. */
  files: { filename: string; offset: number; size: number }[];
};

/** What one valid module selection needs. */
export type BlinkIdModelConfiguration = {
  /** The enabled modules and options, in `BlinkIdModuleSelection` order. */
  modules: (keyof BlinkIdModuleSelection)[];
  /** The pack's filename; omitted when the selection needs no model files. */
  pack?: string;
  /** The OTA databases the selection needs. */
  otaFilenames: string[];
};

/**
 * `blinkid-model-packs.json`: one pack of concatenated model files per distinct module configuration, built from core's
 * module manifest, which the worker never reads.
 */
export type BlinkIdModelPackIndex = {
  schemaVersion: number;
  /** SHA-256 of each model file, by filename. */
  sha256: Record<string, string>;
  packs: BlinkIdModelPack[];
  configurations: BlinkIdModelConfiguration[];
};

declare const modelPackIndex: BlinkIdModelPackIndex;

export default modelPackIndex;
