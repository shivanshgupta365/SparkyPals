#!/usr/bin/env node

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const args = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
  args.set(process.argv[index], process.argv[index + 1]);
}

const platform = args.get("--platform");
const output = args.get("--output");
if (!["macos", "windows"].includes(platform) || !output) {
  console.error(
    "Usage: create-tauri-release-config.mjs --platform <macos|windows> --output <path>",
  );
  process.exit(2);
}

const pubkey = process.env.TAURI_UPDATER_PUBLIC_KEY?.trim();
const endpoint = process.env.TAURI_UPDATER_ENDPOINT?.trim();
if (!pubkey || !endpoint) {
  console.error(
    "TAURI_UPDATER_PUBLIC_KEY and TAURI_UPDATER_ENDPOINT are required.",
  );
  process.exit(1);
}

const config = {
  bundle: {
    createUpdaterArtifacts: true,
  },
  plugins: {
    updater: {
      pubkey,
      endpoints: [endpoint],
      windows: {
        installMode: "passive",
      },
    },
  },
};

if (platform === "windows") {
  const thumbprint =
    process.env.WINDOWS_CERTIFICATE_THUMBPRINT_RESOLVED?.trim();
  if (!thumbprint) {
    console.error("The imported Windows certificate thumbprint is missing.");
    process.exit(1);
  }

  config.bundle.windows = {
    certificateThumbprint: thumbprint,
    digestAlgorithm: "sha256",
    timestampUrl:
      process.env.WINDOWS_TIMESTAMP_URL?.trim() ||
      "http://timestamp.digicert.com",
  };
}

const destination = resolve(output);
await mkdir(dirname(destination), { recursive: true });
await writeFile(destination, `${JSON.stringify(config, null, 2)}\n`, {
  mode: 0o600,
});
console.log(`Created release-only Tauri configuration at ${destination}`);
