import { spawn } from "node:child_process";
import dgram from "node:dgram";
import os from "node:os";

async function routedIpv4Address() {
  return new Promise((resolve) => {
    const socket = dgram.createSocket("udp4");
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      socket.close();
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 750);
    socket.once("error", () => {
      clearTimeout(timer);
      finish(null);
    });
    socket.connect(53, "1.1.1.1", () => {
      clearTimeout(timer);
      const address = socket.address();
      finish(typeof address === "object" ? address.address : null);
    });
  });
}

async function resolveLanHost() {
  const explicit = process.env.SPARKYPALS_LAN_HOST?.trim();
  if (explicit) return explicit;
  const routed = await routedIpv4Address();
  if (routed) return routed;
  for (const interfaces of Object.values(os.networkInterfaces())) {
    for (const entry of interfaces ?? []) {
      if (entry.family === "IPv4" && !entry.internal) return entry.address;
    }
  }
  return "127.0.0.1";
}

const lanHost = await resolveLanHost();
const webOrigin = `http://${lanHost}:3001`;
const desktopOrigin = `http://${lanHost}:1420`;
const realtimeOrigin = `http://${lanHost}:3010`;

const baseEnv = {
  ...process.env,
  APP_ORIGIN: webOrigin,
  APP_BASE_URL: webOrigin,
  DESKTOP_ALLOWED_ORIGINS: [
    desktopOrigin,
    "http://localhost:1420",
    "http://127.0.0.1:1420",
    "tauri://localhost",
    "http://tauri.localhost",
  ].join(","),
  REALTIME_ALLOWED_ORIGINS: [
    desktopOrigin,
    webOrigin,
    "http://localhost:1420",
    "http://localhost:3001",
  ].join(","),
  VITE_WEB_API_URL: webOrigin,
  VITE_REALTIME_URL: realtimeOrigin,
  VITE_GUARDIAN_PORTAL_URL: `${webOrigin}/guardians`,
  VITE_DEV_ALLOWED_HOSTS: [lanHost, "localhost", "127.0.0.1", "terminal.local"].join(","),
};

const commands = [
  ["web", "npm", ["run", "dev:web", "--", "-H", "0.0.0.0", "-p", "3001"]],
  ["realtime", "npm", ["run", "realtime"]],
  ["desktop", "npm", ["run", "dev:desktop"]],
];

console.log("SparkyPals LAN tester");
console.log(`Desktop preview: ${desktopOrigin}`);
console.log(`Guardian/web portal: ${webOrigin}`);
console.log(`Realtime gateway: ${realtimeOrigin}`);
console.log("Keep this terminal open while testers use the app.");

const children = commands.map(([name, command, args]) => {
  const child = spawn(command, args, {
    env: baseEnv,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (chunk) => process.stdout.write(`[${name}] ${chunk}`));
  child.stderr.on("data", (chunk) => process.stderr.write(`[${name}] ${chunk}`));
  child.on("exit", (code, signal) => {
    if (signal) {
      console.error(`[${name}] stopped by ${signal}`);
    } else if (code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  return child;
});

function shutdown(signal) {
  console.log(`\nStopping SparkyPals LAN tester after ${signal}.`);
  for (const child of children) child.kill("SIGTERM");
  setTimeout(() => process.exit(0), 750).unref();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
