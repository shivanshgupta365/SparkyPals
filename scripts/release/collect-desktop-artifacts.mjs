#!/usr/bin/env node

import { createHash } from "node:crypto";
import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import { fileURLToPath } from "node:url";

function parseArguments(argv) {
  const parsed = new Map();
  for (let index = 2; index < argv.length; index += 2) {
    parsed.set(argv[index], argv[index + 1]);
  }
  return parsed;
}

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(path)));
    } else if (entry.isFile()) {
      files.push(path);
    }
  }
  return files;
}

function isReleaseArtifact(platform, path) {
  const portable = path.split(sep).join("/");
  if (!portable.includes("/release/bundle/")) return false;

  if (platform === "macos") {
    return (
      portable.includes("/bundle/dmg/") && portable.endsWith(".dmg")
    ) || (
      portable.includes("/bundle/macos/") &&
      (portable.endsWith(".app.tar.gz") ||
        portable.endsWith(".app.tar.gz.sig"))
    );
  }

  if (platform === "windows") {
    const isBundle =
      portable.includes("/bundle/msi/") || portable.includes("/bundle/nsis/");
    return (
      isBundle &&
      (portable.endsWith(".msi") ||
        portable.endsWith(".exe") ||
        portable.endsWith(".msi.zip") ||
        portable.endsWith(".nsis.zip") ||
        portable.endsWith(".sig"))
    );
  }

  return false;
}

async function sha256(path) {
  const contents = await readFile(path);
  return createHash("sha256").update(contents).digest("hex");
}

const args = parseArguments(process.argv);
const platform = args.get("--platform");
const targetRoot = args.get("--target-root");
const expectedTarget = args.get("--expected-target");
const output = args.get("--output");
const requireUpdater = args.get("--require-updater") === "true";

if (!["macos", "windows"].includes(platform) || !targetRoot || !output) {
  console.error(
    "Usage: collect-desktop-artifacts.mjs --platform <macos|windows> --target-root <path> --output <path> [--require-updater true|false]",
  );
  process.exit(2);
}

const sourceRoot = resolve(targetRoot);
const outputRoot = resolve(output);
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDirectory, "../..");
const artifactStagingRoot = join(repositoryRoot, "release-artifacts");
const outputRelativeToStaging = relative(artifactStagingRoot, outputRoot);
if (
  !outputRelativeToStaging ||
  outputRelativeToStaging.startsWith("..") ||
  isAbsolute(outputRelativeToStaging)
) {
  console.error(
    `Output must be a child directory of ${artifactStagingRoot}.`,
  );
  process.exit(2);
}

const allFiles = await walk(sourceRoot);
const sourceArtifacts = allFiles.filter((path) => {
  if (!isReleaseArtifact(platform, path)) return false;
  if (!expectedTarget) return true;
  const portable = path.split(sep).join("/");
  return portable.includes(`/${expectedTarget}/release/bundle/`);
});

const requiredExtensions =
  platform === "macos"
    ? [".dmg"]
    : requireUpdater
      ? [".msi", ".exe"]
      : [".exe"];
const missing = requiredExtensions.filter(
  (extension) => !sourceArtifacts.some((path) => path.endsWith(extension)),
);
if (missing.length > 0) {
  console.error(
    `Missing required ${platform} installer types: ${missing.join(", ")}`,
  );
  process.exit(1);
}
if (
  requireUpdater &&
  !sourceArtifacts.some((path) => path.endsWith(".sig"))
) {
  console.error(`Missing signed ${platform} updater artifacts.`);
  process.exit(1);
}

await rm(outputRoot, { recursive: true, force: true });
await mkdir(outputRoot, { recursive: true });
const manifestFiles = [];
const outputNames = new Set();
for (const source of sourceArtifacts.sort()) {
  const outputName = basename(source);
  if (outputNames.has(outputName)) {
    console.error(
      `Cannot flatten release artifacts because ${outputName} occurs more than once.`,
    );
    process.exit(1);
  }
  outputNames.add(outputName);
  const destination = join(outputRoot, outputName);
  await copyFile(source, destination);
  const metadata = await stat(destination);
  manifestFiles.push({
    path: outputName,
    bytes: metadata.size,
    sha256: await sha256(destination),
  });
}

const packageMetadata = JSON.parse(
  await readFile(join(repositoryRoot, "package.json"), "utf8"),
);
const desktopPackageMetadata = JSON.parse(
  await readFile(join(repositoryRoot, "apps/desktop/package.json"), "utf8"),
);
const tauriMetadata = JSON.parse(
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
if (
  packageMetadata.version !== tauriMetadata.version ||
  desktopPackageMetadata.version !== tauriMetadata.version ||
  cargoVersion !== tauriMetadata.version
) {
  console.error(
    `Version mismatch: package.json=${packageMetadata.version}, apps/desktop/package.json=${desktopPackageMetadata.version}, tauri.conf.json=${tauriMetadata.version}, Cargo.toml=${cargoVersion || "missing"}`,
  );
  process.exit(1);
}

const checksumName = `SHA256SUMS.${platform}.txt`;
const manifestName = `release-manifest.${platform}.json`;
const checksumContents = manifestFiles
  .map((file) => `${file.sha256}  ${file.path}`)
  .join("\n");
await writeFile(
  join(outputRoot, checksumName),
  `${checksumContents}\n`,
  "utf8",
);
await writeFile(
  join(outputRoot, manifestName),
  `${JSON.stringify(
    {
      product: tauriMetadata.productName,
      version: tauriMetadata.version,
      platform,
      target: expectedTarget || null,
      updaterArtifactsRequired: requireUpdater,
      files: manifestFiles,
    },
    null,
    2,
  )}\n`,
  "utf8",
);

console.log(
  `Collected ${manifestFiles.length} ${platform} artifacts in ${relative(process.cwd(), outputRoot) || basename(outputRoot)}.`,
);
