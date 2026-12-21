# Web SDK Example Applications

This directory contains example applications for Microblink Web SDKs.

## Available Examples

### BlinkID

- [BlinkID Simple](./blinkid/blinkid-simple/): A simple example of how to use the BlinkID SDK.
- [BlinkID Advanced Setup](./blinkid/blinkid-advanced-setup/): Demonstrates advanced setup and customization of the BlinkID SDK.
- [BlinkID Custom UI](./blinkid/blinkid-custom-ui/): Shows how to build an application-owned interface with the framework-independent Core entrypoints.
- [BlinkID OTA Setup](./blinkid/blinkid-ota-setup/): Demonstrates how to configure over-the-air (OTA) document-support resource updates when initializing BlinkID.
- [BlinkID UI Overrides](./blinkid/blinkid-ui-overrides/): Shows how to disable or replace selected parts of the provided UI while retaining the scanning interface.
- [BlinkID Photo Upload](./blinkid/blinkid-photo-upload/): An example of how to use the BlinkID SDK with photo upload functionality.
- [BlinkID Core API](./blinkid/blinkid-core-api/): Shows how to use the core API of the BlinkID SDK.
- [BlinkID Preload](./blinkid/blinkid-preload/): Demonstrates how to preload the BlinkID SDK for faster initialization.

### BlinkCard

- [BlinkCard Simple](./blinkcard/blinkcard-simple/): A simple example of how to use the BlinkCard SDK.
- [BlinkCard Advanced Setup](./blinkcard/blinkcard-advanced-setup/): Demonstrates advanced setup and customization of the BlinkCard SDK.
- [BlinkCard Custom UI](./blinkcard/blinkcard-custom-ui/): Shows how to build an application-owned interface with the framework-independent Core entrypoints.

### Camera

- [Camera Manager](./camera-manager/camera-manager/): An example of how to use the camera manager.
- [Camera Manager Custom UI](./camera-manager/camera-manager-custom-ui/): Shows camera controls and frame capture with an application-owned interface.
- [Camera Selection](./camera-manager/camera-selection/): An example of how to use the camera selection feature.

### BlinkID Verify

- [BlinkID Verify Simple](./blinkid-verify/blinkid-verify-simple/): A simple example of how to use the BlinkID Verify SDK.
- [BlinkID Verify Advanced Setup](./blinkid-verify/blinkid-verify-advanced-setup/): Demonstrates advanced setup and customization of the BlinkID Verify SDK.
- [BlinkID Verify Custom UI](./blinkid-verify/blinkid-verify-custom-ui/): Shows how to build an application-owned interface with the framework-independent Core entrypoints.

### Biometrics

- [Biometrics Simple](./biometrics/biometrics-simple/): Guided face capture with `createBiometricsUi`.
- [Biometrics Advanced Setup](./biometrics/biometrics-advanced-setup/): Composes guided capture from the headless SDK, UX Manager, and Camera Manager packages.
- [Biometrics Custom UI](./biometrics/biometrics-custom-ui/): Headless face capture with `createBiometrics`, Camera Manager, and an application-owned interface.

## Getting Started

To run any of the example applications, follow these steps:

### 1. Install Dependencies

From the root of the monorepo, install the necessary dependencies using `pnpm`:

```bash
pnpm install
```

### 2. Build Monorepo Packages

Before running the example applications, you need to build the monorepo packages. From the root of the monorepo, run:

```bash
pnpm build:packages
```

### 3. Set up the License Key

BlinkID, BlinkCard, BlinkID Verify, and Biometrics example applications require a license key to run. You can obtain a free trial license key by registering on the [Microblink Developer Hub](https://developer.microblink.com/license/new).

After obtaining the license key, create a `.env.local` file in the root of the specific example application you want to run (e.g., `apps/examples/blinkid/blinkid-simple/.env.local`) and add the following line:

```env
VITE_<PRODUCT>_LICENCE_KEY=your-license-key
```

Replace `your-license-key` with the actual license key you obtained.

**Note:** The `camera-manager` and `camera-selection` examples do not require a license key.

### 4. Set up BlinkID Verify

The [simple](./blinkid-verify/blinkid-verify-simple/) and [advanced](./blinkid-verify/blinkid-verify-advanced-setup/) BlinkID Verify examples leave `verifyApiBaseUrl` unset, so the SDK posts each capture to this page's origin at `/api/v3/verify`. The SDK sends no API key. While `pnpm dev` is running, the dev server forwards that route to your Verify host and adds `Authorization`.

In the same `.env.local` file, set:

```env
VITE_<PRODUCT>_LICENCE_KEY=
VERIFY_API_URL=https://your-verify-api.example.com
VERIFY_API_KEY=
```

`VERIFY_API_URL` is the https origin. The forwarded request always uses `/api/v3/verify` on that host. `VERIFY_API_KEY` is optional. When it is set, that string is the `Authorization` header value. Keep the `VERIFY_API_` prefix. Vite inlines only names that start with `VITE_`, so these values stay on the dev server.

The [custom UI](./blinkid-verify/blinkid-verify-custom-ui/) example stops after capture, so it needs only the license key.

### 5. Run an Example Application

Navigate to the directory of the example you want to run and start the development server.

For example, to run the `blinkid-simple` example:

```bash
cd apps/examples/blinkid/blinkid-simple
pnpm dev
```

This will start a development server, and you can view the application in your browser at the address provided in the terminal.
