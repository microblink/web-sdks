import { builtinModules } from "node:module";

import { getPackagePath, linkResources, getBrowserslistEsbuildTarget } from "@microblink/repo-utils";
import { stripIndents } from "common-tags";
import { defineConfig } from "vite";
import { fs, path } from "zx";

import { dependencies } from "./package.json";

const bundledDependency = "@microblink/blinkid-verify-wasm/browser";
// Workspace packages are internal: they are not published, and
// scripts/prepare-publish.mts drops them from the published manifest, so they
// must be bundled. Only the remaining dependencies stay external.
const externalDependencies = new Set(
  Object.entries(dependencies)
    .filter(([, version]) => !version.startsWith("workspace:"))
    .map(([name]) => name),
);

function isExternalDependency(id: string): boolean {
  if (id === bundledDependency || id.startsWith(".") || id.startsWith("/") || id.startsWith("\0")) {
    return false;
  }

  const bare = id.startsWith("node:") ? id.slice("node:".length) : id;
  if (builtinModules.includes(bare)) {
    return true;
  }

  const packageName = bare.startsWith("@") ? bare.split("/").slice(0, 2).join("/") : bare.split("/")[0];

  return externalDependencies.has(packageName);
}

let ranOnce = false;
const resourcesDir = path.resolve(__dirname, "public", "resources");

type Dependency = keyof typeof dependencies;

export default defineConfig((config) => ({
  build: {
    sourcemap: config.mode === "development",
    minify: config.mode === "production",
    target: getBrowserslistEsbuildTarget(),
    lib: {
      formats: ["es"],
      entry: "./src/index.ts",
      fileName: "blinkid-verify-core",
    },
    rollupOptions: {
      external: isExternalDependency,
    },
  },
  plugins: [
    {
      name: "move-resources",
      buildStart: async () => {
        if (ranOnce) {
          return;
        }
        await moveBlinkIdVerifyResources();
        await moveWorker();
        await writeResourceDoc();
        ranOnce = true;
      },
    },
  ],
}));

async function writeResourceDoc() {
  fs.outputFile(
    path.join(resourcesDir, "DO_NOT_MODIFY_THIS_DIRECTORY.md"),
    stripIndents`
      Do not modify the name of this directory, or the files inside it.
      The Wasm and Web Workers will look for the \`resources\` directory on the path.`,
  );
}

async function moveWorker() {
  const packageName: Dependency = "@microblink/blinkid-verify-worker";
  const pkgPath = getPackagePath(packageName);
  if (!pkgPath) {
    throw new Error(`Could not find package path for ${packageName}`);
  }
  const distPath = path.join(pkgPath, "dist");
  if (!fs.pathExistsSync(distPath)) {
    throw new Error(`Dist directory does not exist at ${distPath}. Make sure ${packageName} is built first.`);
  }

  const files = fs.readdirSync(distPath);

  fs.ensureDirSync(resourcesDir);

  for (const filePath of files) {
    await linkResources(path.join(distPath, filePath), path.join(resourcesDir, filePath));
  }
}

async function moveBlinkIdVerifyResources() {
  const packageName: Dependency = "@microblink/blinkid-verify-wasm";
  const pkgPath = getPackagePath(packageName);
  if (!pkgPath) {
    throw new Error(`Could not find package path for ${packageName}`);
  }
  const distPath = path.join(pkgPath, "dist");

  if (!fs.pathExistsSync(distPath)) {
    throw new Error(`Dist directory does not exist at ${distPath}. Make sure ${packageName} is built first.`);
  }

  const files = fs.readdirSync(distPath);
  fs.ensureDirSync(resourcesDir);

  for (const filePath of files) {
    // The browser runtime is bundled into this package. It is not a Wasm resource.
    if (filePath === "browser") {
      continue;
    }

    await linkResources(path.join(distPath, filePath), path.join(resourcesDir, filePath));
  }
}
