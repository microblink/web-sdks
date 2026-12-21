import { getPackagePath } from "@microblink/repo-utils";
import { Simplify } from "type-fest";
import { PackageJsonData, writePackage } from "write-package";
import "zx/globals";

import packageJson from "../package.json";

type PackageKeys = keyof typeof packageJson;
type KeyArray = Simplify<PackageKeys>[];

const publishPath = path.resolve("publish");
const newPackagePath = path.join(publishPath, "package.json");

const pickKeys = (properties: KeyArray) => {
  const corePackageJson = properties.reduce((acc, key) => {
    acc[key] = packageJson[key];
    return acc;
  }, {});
  return corePackageJson;
};

const corePackageJson = pickKeys([
  "name",
  "version",
  "author",
  "type",
  "main",
  "module",
  "description",
  "keywords",
  "files",
]);

await fs.emptyDir(publishPath);

await fs.copy("dist", path.join(publishPath, "dist"));
for (const entrypoint of ["index", "core", "ui"]) {
  await fs.copy(
    path.join("types", `${entrypoint}.rollup.d.ts`),
    path.join(publishPath, "types", `${entrypoint}.rollup.d.ts`),
  );
}
await fs.copy("README.md", path.join(publishPath, "README.md"));

// These dependencies are bundled into the main types file, so we don't need to
// include them in the dependencies.
const bundleDependencies = ["@microblink/ux-common"];

const microblinkDependencies = Object.keys(packageJson.dependencies).filter(
  (key) => key.startsWith("@microblink") && !bundleDependencies.includes(key),
);

// Core is a required peer, not a dependency, so the UX Manager always uses the Core the app (or the SDK) installs. A
// dependency would let the package manager install a second, separate Core next to the app's own. The caret range keeps
// standalone installs working with a direct Core dependency; keep Core and UX Manager on the same version.
const productCorePackage = "@microblink/blinkid-verify-core";
const productCoreVersion: string = fs.readJsonSync(
  path.join(getPackagePath(productCorePackage), "package.json"),
).version;
const peerDependencies = { ...packageJson.peerDependencies, [productCorePackage]: `^${productCoreVersion}` };

// Since monorepo dependencies resolve to the version "workspace:*", we need
// to resolve the actual versions of the dependencies before publishing the
// package.
const mbDepsWithVersion = microblinkDependencies.reduce<PackageJsonData["dependencies"]>((acc, key) => {
  const pkgPath = getPackagePath(key);
  const pkgJson = fs.readJsonSync(path.join(pkgPath, "package.json"));
  if (!acc) {
    return;
  }
  acc[key] = `^${pkgJson.version}`;
  return acc;
}, {});

// add type-fest to dependencies
const typeFestVersion = packageJson.dependencies["type-fest"];
mbDepsWithVersion!["type-fest"] = typeFestVersion;
// The bundled `solid-zustand` imports `zustand` at runtime. It is a regular dependency, not a peer, so apps keep their
// own `zustand` version.
mbDepsWithVersion!.zustand = packageJson.dependencies.zustand;

await writePackage(
  newPackagePath,
  {
    ...corePackageJson,
    dependencies: mbDepsWithVersion,
    peerDependencies,
    peerDependenciesMeta: packageJson.peerDependenciesMeta,
    access: "public",
    registry: "https://registry.npmjs.org/",
    types: "./types/index.rollup.d.ts",
    homepage: "https://github.com/microblink/web-sdks",
    repository: {
      type: "git",
      url: "git+https://github.com/microblink/web-sdks.git",
    },
    exports: {
      ".": {
        types: "./types/index.rollup.d.ts",
        import: "./dist/blinkid-verify-ux-manager.js",
      },
      "./core": {
        types: "./types/core.rollup.d.ts",
        import: "./dist/core.js",
      },
      "./ui": {
        types: "./types/ui.rollup.d.ts",
        import: "./dist/ui.js",
      },
      "./package.json": "./package.json",
    },
  } as PackageJsonData,
  {
    normalize: true,
    indent: 2,
  },
);
