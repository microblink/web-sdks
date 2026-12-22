# BlinkID Verify Simple Example

This example application provides a minimal demonstration of how to integrate and use the BlinkID Verify SDK in a web application. It showcases the simplest way to get started with document scanning.

## Functionality

The application performs the following actions:

1.  **Initializes BlinkID Verify**: It calls the `createBlinkIdVerify` function, which handles the entire setup process, including loading the SDK, setting up the camera, and creating the UI.

2.  **Submits the capture**: After a successful scan, `verifyOnScanningCompletion` posts the capture to this page's origin at `/api/v3/verify`. The dev server forwards that request.

3.  **Logs the Verify response**: The success callback logs the Verify API result. The error callback logs the failure and retries once when the status is 500–599.

4.  **Cleans up Resources**: After logging the result, it calls the `destroy` method to release all resources used by the SDK.

## Key Features Demonstrated

- **High-Level API**: Shows the usage of the `createBlinkIdVerify` high-level function, which simplifies the integration process by abstracting away the underlying complexities.
- **Minimal Configuration**: Demonstrates how to initialize the SDK with just a license key and minimal UI options.
- **Result Handling**: Provides a straightforward example of how to receive scanning results using a callback.
- **Resource Management**: Illustrates the importance of calling the `destroy` method to clean up resources after the scanning is complete.

## How to Run

Copy `.env.example` to `.env.local`. Set `VITE_BLINKID_VERIFY_LICENCE_KEY`, and set `VERIFY_API_URL` to the https origin of your Verify API. `VERIFY_API_KEY` is optional. When set, it is sent as the `Authorization` value. The example leaves `verifyApiBaseUrl` unset, so the SDK posts to `/api/v3/verify` on this dev server.

For install and start commands, see the [examples README](../../README.md).
