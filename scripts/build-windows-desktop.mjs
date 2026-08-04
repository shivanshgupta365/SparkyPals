import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import process from "node:process";

if (process.platform !== "win32") {
  console.error(
    "Windows desktop packaging must run on Windows with the Tauri Windows toolchain installed. "
    + `Current platform is ${process.platform}.`,
  );
  process.exit(2);
}

const { version } = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);
const bundles = version.includes("-") ? "nsis" : "nsis,msi";
console.log(
  version.includes("-")
    ? `Building Windows prerelease ${version} as NSIS; MSI requires a release version without a semantic prerelease label.`
    : `Building Windows release ${version} as NSIS and MSI.`,
);

const child = spawn(
  "npm",
  [
    "run",
    "tauri:build",
    "--workspace",
    "@sparkypals/desktop",
    "--",
    "--target",
    "x86_64-pc-windows-msvc",
    "--bundles",
    bundles,
  ],
  { stdio: "inherit", env: process.env },
);

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
