import { spawn } from "node:child_process";
import process from "node:process";

if (process.platform !== "win32") {
  console.error(
    "Windows desktop packaging must run on Windows with the Tauri Windows toolchain installed. "
    + `Current platform is ${process.platform}.`,
  );
  process.exit(2);
}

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
    "nsis,msi",
  ],
  { stdio: "inherit", env: process.env },
);

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
