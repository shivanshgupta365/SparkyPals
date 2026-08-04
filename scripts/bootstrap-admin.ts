import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const DEFAULT_BASE_URL = process.env.APP_BASE_URL ?? "http://127.0.0.1:3000";

async function main() {
  const rl = createInterface({ input, output });
  const email = (await rl.question("Admin email: ")).trim();
  const password = (await rl.question("Admin password: ")).trim();
  const name = (await rl.question("Display name: ")).trim();
  const ageBand = ((await rl.question("Age band [8-10|11-13|14-16] (default 14-16): ")).trim() ||
    "14-16") as "8-10" | "11-13" | "14-16";
  const includeSampleSpaces =
    ((await rl.question("Include sample starter spaces? [y/N]: ")).trim().toLowerCase() === "y");
  rl.close();

  const response = await fetch(`${DEFAULT_BASE_URL}/api/auth/bootstrap`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      password,
      name,
      ageBand,
      includeSampleSpaces,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    console.error("Bootstrap failed:", payload);
    process.exit(1);
  }

  console.log("Bootstrap complete:", payload);
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
