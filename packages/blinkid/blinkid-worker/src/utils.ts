/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { RedactionSettings } from "@microblink/blinkid-wasm";

/**
 * This function merges the user provided redaction settings with the default ones, this covers the case where the user
 * can explicitly return "redactBarcode: undefined", in which case we want to use the default boolean (false) instead
 */
export function mergeRedactionSettings(
  defaultRedactionSettings: RedactionSettings,
  redactionSettings: Partial<RedactionSettings>,
): RedactionSettings {
  return {
    ...redactionSettings,
    redactBarcode: redactionSettings.redactBarcode ?? defaultRedactionSettings.redactBarcode,
    redactMrz: redactionSettings.redactMrz ?? defaultRedactionSettings.redactMrz,
    fields: redactionSettings.fields ?? defaultRedactionSettings.fields,
    mode: redactionSettings.mode ?? defaultRedactionSettings.mode,
  };
}

/**
 * A plain Error with a distinct name. Comlink passes only an error's name and message to the main thread, so the name
 * is what callers can check.
 */
export const namedError = (name: string, message: string) => Object.assign(new Error(message), { name });

/** Trims whitespace and trailing slashes from a resource URL. */
export const trimResourceUrl = (url: string) => {
  const trimmed = url.trim();
  let end = trimmed.length;

  // A loop instead of /\/+$/, which backtracks quadratically on long runs of "/" not at the end.
  while (end > 0 && trimmed[end - 1] === "/") {
    end--;
  }

  return trimmed.slice(0, end);
};
