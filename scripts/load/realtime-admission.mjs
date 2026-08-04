import { io } from "socket.io-client";

const urls = (process.env.REALTIME_ADMISSION_URLS ?? "http://127.0.0.1:3010")
  .split(",")
  .map((url) => url.trim())
  .filter(Boolean);
const attempts = Number(process.env.REALTIME_ADMISSION_ATTEMPTS ?? 4);
const expectedAccepted = Number(process.env.REALTIME_ADMISSION_EXPECTED ?? 3);

async function accessToken() {
  if (process.env.REALTIME_ADMISSION_ACCESS_TOKEN) return process.env.REALTIME_ADMISSION_ACCESS_TOKEN;
  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const email = process.env.REALTIME_ADMISSION_EMAIL;
  const password = process.env.REALTIME_ADMISSION_PASSWORD;
  if (!url || !key || !email || !password) {
    throw new Error("Provide an access token or Supabase URL/key plus REALTIME_ADMISSION_EMAIL and REALTIME_ADMISSION_PASSWORD.");
  }
  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw new Error(`Admission test sign-in failed with HTTP ${response.status}.`);
  const payload = await response.json();
  if (typeof payload.access_token !== "string") throw new Error("Admission test received no access token.");
  return payload.access_token;
}

function connect(url, token) {
  const socket = io(url, {
    transports: ["websocket"],
    upgrade: false,
    forceNew: true,
    reconnection: false,
    timeout: 10_000,
    auth: { accessToken: token },
  });
  return new Promise((resolve) => {
    socket.once("connect", () => resolve({ socket, accepted: true, error: null }));
    socket.once("connect_error", (error) => {
      socket.disconnect();
      resolve({ socket, accepted: false, error: error.message });
    });
  });
}

const token = await accessToken();
const results = [];
try {
  for (let index = 0; index < attempts; index += 1) {
    results.push(await connect(urls[index % urls.length], token));
  }
  const accepted = results.filter((result) => result.accepted).length;
  const rejected = results.filter((result) => !result.accepted);
  const passed = accepted === expectedAccepted
    && rejected.length === attempts - expectedAccepted
    && rejected.every((result) => result.error === "too_many_user_connections");
  console.log(JSON.stringify({
    passed,
    gatewayNodes: urls.length,
    attempts,
    accepted,
    rejected: rejected.map((result) => result.error),
  }, null, 2));
  if (!passed) process.exitCode = 1;
} finally {
  for (const result of results) result.socket.disconnect();
}
