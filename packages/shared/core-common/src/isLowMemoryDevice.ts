/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import { getDeviceInfo } from "./deviceInfo/deviceInfo";

/**
 * Determines whether the device is a low-memory device.
 *
 * This function checks if the device is mobile (Mobile or Tablet form factor) and has less than 4GB of memory. For iOS
 * devices this will always return undefined, since we don't have memory information.
 *
 * @returns `true` for a low-memory device, `false` otherwise, or `undefined` if the decision cannot be made (e.g.,
 *   memory info unavailable)
 */
export async function isLowMemoryDevice(): Promise<boolean | undefined> {
  const deviceInfo = await getDeviceInfo();

  const isMobile = deviceInfo.derivedDeviceInfo.formFactors.some(
    (formFactor) => formFactor === "Mobile" || formFactor === "Tablet",
  );
  if (isMobile && deviceInfo.memory !== undefined) {
    return deviceInfo.memory < 4;
  }

  // If not mobile or memory info unavailable, return undefined
  return undefined;
}
