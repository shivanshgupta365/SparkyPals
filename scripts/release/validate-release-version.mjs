#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDirectory, "../..");

const rootPackage = JSON.parse(
  await readFile(join(repositoryRoot, "package.json"), "utf8"),
);
const desktopPackage = JSON.parse(
  await readFile(join(repositoryRoot, "apps/desktop/package.json"), "utf8"),
);
const tauriConfig = JSON.parse(
  await readFile(
    join(repositoryRoot, "apps/desktop/src-tauri/tauri.conf.json"),
    "utf8",
  ),
);
const cargoManifest = await readFile(
  join(repositoryRoot, "apps/desktop/src-tauri/Cargo.toml"),
  "utf8",
);
const cargoPackageSection = cargoManifest.split("[package]", 2)[1] || "";
const cargoVersion = cargoPackageSection.match(
  /^\s*version\s*=\s*"([^"]+)"/m,
)?.[1];

const versions = new Map([
  ["package.json", rootPackage.version],
  ["apps/desktop/package.json", desktopPackage.version],
  ["apps/desktop/src-tauri/tauri.conf.json", tauriConfig.version],
  ["apps/desktop/src-tauri/Cargo.toml", cargoVersion],
]);
const uniqueVersions = new Set(versions.values());
if (uniqueVersions.size !== 1 || uniqueVersions.has(undefined)) {
  console.error(
    `Desktop release versions differ: ${[...versions]
      .map(([file, version]) => `${file}=${version || "missing"}`)
      .join(", ")}`,
  );
  process.exit(1);
}

const [version] = uniqueVersions;
if (
  process.env.GITHUB_REF_TYPE === "tag" &&
  ![`v${version}`, `v${version}-local-tester`].includes(
    process.env.GITHUB_REF_NAME,
  )
) {
  console.error(
    `Release tag ${process.env.GITHUB_REF_NAME} does not match v${version} or v${version}-local-tester.`,
  );
  process.exit(1);
}

console.log(`Desktop release version ${version} is aligned.`);
