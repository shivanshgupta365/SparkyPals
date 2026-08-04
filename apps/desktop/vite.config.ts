import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

import {
  resolveDesktopApiUrl,
  resolveGuardianPortalUrl,
  resolveRealtimeOrigin,
} from "./src/lib/runtime-config";

export default defineConfig(({ mode }) => {
  const workspaceRoot = path.resolve(__dirname, "../..");
  const loadedEnv = loadEnv(mode, workspaceRoot, "VITE_");
  const processEnv = Object.fromEntries(
    Object.entries(process.env).filter(([key, value]) => key.startsWith("VITE_") && typeof value === "string"),
  );
  const env = { ...loadedEnv, ...processEnv };
  const webApiTarget = env.VITE_WEB_API_URL || "http://localhost:3001";
  const allowedHosts = (env.VITE_DEV_ALLOWED_HOSTS || "localhost,127.0.0.1,terminal.local")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);
  const localTester = env.VITE_DESKTOP_CHANNEL === "local-tester";
  if (mode === "production") {
    resolveDesktopApiUrl("/api/health", {
      native: true,
      development: false,
      localTester,
      configuredApiOrigin: env.VITE_WEB_API_URL,
    });
    resolveGuardianPortalUrl({
      development: false,
      localTester,
      configuredGuardianUrl: env.VITE_GUARDIAN_PORTAL_URL,
    });
    resolveRealtimeOrigin({
      development: false,
      localTester,
      configuredRealtimeOrigin: env.VITE_REALTIME_URL,
    });
  }

  return {
    plugins: [react()],
    envDir: workspaceRoot,
    publicDir: path.resolve(workspaceRoot, "public"),
    clearScreen: false,
    server: {
      host: "0.0.0.0",
      port: 1420,
      strictPort: true,
      allowedHosts,
      proxy: {
        "/api": {
          target: webApiTarget,
          changeOrigin: false,
        },
      },
      watch: {
        ignored: ["**/src-tauri/**"],
      },
    },
    envPrefix: ["VITE_", "TAURI_"],
    build: {
      target: process.env.TAURI_ENV_PLATFORM === "windows" ? "chrome105" : "safari13",
      minify: process.env.TAURI_ENV_DEBUG ? false : "esbuild",
      sourcemap: Boolean(process.env.TAURI_ENV_DEBUG),
    },
  };
});
