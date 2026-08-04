import { readFile } from "node:fs/promises";

const args = process.argv.slice(2);
let expectedTracks = 0;
let maximumLossPercent = 1;
const files = [];

for (let index = 0; index < args.length; index += 1) {
  if (args[index] === "--expected-tracks") {
    expectedTracks = Number(args[++index]);
  } else if (args[index] === "--maximum-loss-percent") {
    maximumLossPercent = Number(args[++index]);
  } else {
    files.push(args[index]);
  }
}

if (!Number.isInteger(expectedTracks) || expectedTracks < 1 || !files.length) {
  throw new Error("Usage: validate-livekit-output.mjs --expected-tracks N [--maximum-loss-percent N] LOG...");
}

const failurePattern = /could not connect|connection timeout|NaN(?:mbps|kbps)|panic|fatal/i;
const results = [];

for (const file of files) {
  const output = (await readFile(file, "utf8")).replace(/\u001b\[[0-9;]*m/g, "");
  const failures = output.match(failurePattern);
  const totalPattern = new RegExp(`\\|\\s*Total\\s*\\|\\s*${expectedTracks}/${expectedTracks}\\s*\\|`);
  const unicodeTotalPattern = new RegExp(`│\\s*Total\\s*│\\s*${expectedTracks}/${expectedTracks}\\s*│`);
  const lossValues = [...output.matchAll(/\((\d+(?:\.\d+)?)%\)/g)].map((match) => Number(match[1]));
  const maximumObservedLoss = lossValues.length ? Math.max(...lossValues) : Number.POSITIVE_INFINITY;
  const complete = totalPattern.test(output) || unicodeTotalPattern.test(output);
  const passed = !failures && complete && maximumObservedLoss <= maximumLossPercent;
  results.push({ file, passed, complete, maximumObservedLoss, failure: failures?.[0] ?? null });
}

const failed = results.filter((result) => !result.passed);
console.log(JSON.stringify({
  passed: failed.length === 0,
  rooms: results.length,
  expectedTracksPerRoom: expectedTracks,
  maximumLossPercent,
  failed,
}, null, 2));

if (failed.length) process.exitCode = 1;
