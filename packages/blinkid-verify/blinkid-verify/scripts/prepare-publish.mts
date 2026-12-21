import { getPackagePath } from "@microblink/repo-utils";
import { Simplify } from "type-fest";
import "zx/globals";
import { PackageJsonData, writePackage } from "write-package";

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
  "peerDependencies",
]);

await fs.emptyDir(publishPath);

await fs.copy("dist", path.join(publishPath, "dist"));
await fs.copy("types/index.rollup.d.ts", path.join(publishPath, "types/index.rollup.d.ts"));
await fs.copy("README.md", path.join(publishPath, "README.md"));

// Since monorepo dependencies resolve to the version "workspace:*", we need
// to resolve the actual versions of the dependencies before publishing the
// package.

const microblinkDependencies = Object.keys(packageJson.dependencies).filter((key) => key.startsWith("@microblink"));

// The SDK ships `dist/resources` (worker and Wasm) copied from this exact Core build, and the product family (wrapper,
// Core, UX Manager) is released as one fixed version group. Pin Core and UX Manager exactly so a fresh install cannot
// resolve a newer UX Manager or Core. The UX Manager takes Core as a peer, which this exact Core satisfies, so there is
// one Core. Camera Manager keeps a caret range so it stays overridable.
const exactFamilyPackages = new Set(["@microblink/blinkid-verify-core", "@microblink/blinkid-verify-ux-manager"]);

const mbDepsWithVersion = microblinkDependencies.reduce<PackageJsonData["dependencies"]>((acc, key) => {
  const pkgPath = getPackagePath(key);
  const pkgJson = fs.readJsonSync(path.join(pkgPath, "package.json"));
  if (!acc) {
    return;
  }
  acc[key] = exactFamilyPackages.has(key) ? pkgJson.version : `^${pkgJson.version}`;
  return acc;
}, {});

// add type-fest to dependencies
const typeFestVersion = packageJson.dependencies["type-fest"];
mbDepsWithVersion!["type-fest"] = typeFestVersion;

await writePackage(
  newPackagePath,
  {
    ...corePackageJson,
    dependencies: mbDepsWithVersion,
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
        import: "./dist/blinkid-verify.js",
      },
      "./package.json": "./package.json",
    },
  } as PackageJsonData,
  {
    normalize: true,
    indent: 2,
  },
);
