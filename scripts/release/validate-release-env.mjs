#!/usr/bin/env node

const args = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
  args.set(process.argv[index], process.argv[index + 1]);
}

const platform = args.get("--platform");
if (platform !== "macos" && platform !== "windows") {
  console.error("Usage: validate-release-env.mjs --platform <macos|windows>");
  process.exit(2);
}

const common = [
  "TAURI_SIGNING_PRIVATE_KEY",
  "TAURI_UPDATER_PUBLIC_KEY",
  "TAURI_UPDATER_ENDPOINT",
];
const platformSpecific =
  platform === "macos"
    ? [
        "APPLE_CERTIFICATE",
        "APPLE_CERTIFICATE_PASSWORD",
        "APPLE_SIGNING_IDENTITY",
        "APPLE_ID",
        "APPLE_PASSWORD",
        "APPLE_TEAM_ID",
      ]
    : ["WINDOWS_CERTIFICATE", "WINDOWS_CERTIFICATE_PASSWORD"];

const missing = [...common, ...platformSpecific].filter(
  (name) => !process.env[name]?.trim(),
);

if (missing.length > 0) {
  console.error(
    `Trusted ${platform} release is blocked. Configure: ${missing.join(", ")}`,
  );
  process.exit(1);
}

let updaterEndpoint;
try {
  updaterEndpoint = new URL(process.env.TAURI_UPDATER_ENDPOINT);
} catch {
  console.error("TAURI_UPDATER_ENDPOINT must be an absolute HTTPS URL.");
  process.exit(1);
}

if (updaterEndpoint.protocol !== "https:") {
  console.error("TAURI_UPDATER_ENDPOINT must use HTTPS.");
  process.exit(1);
}

console.log(`Trusted ${platform} release credentials are present.`);
