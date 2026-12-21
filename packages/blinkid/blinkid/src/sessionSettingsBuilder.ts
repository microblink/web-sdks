/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

import {
  buildDocumentPhotoSettings,
  buildDocumentVideoSettings,
  buildStandaloneBarcodeSettings,
  buildVerifyCaptureSettings,
  type DocumentPhotoUseCase,
  type DocumentVideoUseCase,
  type PresetSessionSettings,
} from "@microblink/blinkid-core";

/** Builds the session settings presets. They need no SDK, so they can pick the modules to load before it loads. */
export class SessionSettingsBuilder {
  buildDocumentPhotoSettings(useCase?: DocumentPhotoUseCase): PresetSessionSettings {
    return buildDocumentPhotoSettings(useCase);
  }

  buildDocumentVideoSettings(useCase?: DocumentVideoUseCase): PresetSessionSettings {
    return buildDocumentVideoSettings(useCase);
  }

  buildStandaloneBarcodeSettings(): PresetSessionSettings {
    return buildStandaloneBarcodeSettings();
  }

  buildVerifyCaptureSettings(): PresetSessionSettings {
    return buildVerifyCaptureSettings();
  }
}
