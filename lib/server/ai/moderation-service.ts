import { serverConfig } from "@/lib/server/config";
import type { JournalReflectionOutput } from "@/lib/server/ai/provider";

const BLOCKED_TERMS = [
  "suicide",
  "self harm",
  "sexual",
  "drugs",
  "violence",
  "weapon",
  "alcohol",
];

function stripLinks(value: string) {
  return value.replace(/https?:\/\/\S+/gi, "").replace(/\bwww\.\S+/gi, "").trim();
}
function compact(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function truncate(value: string, max: number) {
  if (value.length <= max) {
    return value;
  }
  return `${value.slice(0, max - 1).trim()}…`;
}

export function filterReflectionOutput(output: JournalReflectionOutput): JournalReflectionOutput {
  const summary = compact(stripLinks(output.summary));
  const prompt = compact(stripLinks(output.prompt));
  const normalized = `${summary} ${prompt}`.toLowerCase();
  const hasBlockedTerm = BLOCKED_TERMS.some((term) => normalized.includes(term));

  if (hasBlockedTerm || !summary || !prompt) {
    return {
      tone: "encouraging",
      summary: "You noticed a meaningful moment, and that kind of awareness builds confidence over time.",
      prompt: "What one small action would help you repeat this tomorrow?",
      model: output.model,
      provider: output.provider,
      tokenUsage: output.tokenUsage,
      latencyMs: output.latencyMs,
      isFallback: true,
    };
  }

  return {
    ...output,
    tone: output.tone === "reflective" ? "reflective" : "encouraging",
    summary: truncate(summary, serverConfig.reflectionMaxChars),
    prompt: truncate(prompt, 160),
  };
}
