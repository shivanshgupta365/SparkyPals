import type { AIProvider, JournalReflectionInput, JournalReflectionOutput } from "@/lib/server/ai/provider";

function safeSentence(input: string, fallback: string) {
  const sentence = input
    .split(/[.!?]/)
    .map((part) => part.trim())
    .filter(Boolean)[0];
  return sentence ? `${sentence}.` : fallback;
}
export class LocalReflectionProvider implements AIProvider {
  async generateJournalReflection(input: JournalReflectionInput): Promise<JournalReflectionOutput> {
    const summaryStart = safeSentence(
      input.body,
      "You noticed something important about your day.",
    );
    return {
      tone: "encouraging",
      summary: `${summaryStart} That kind of awareness helps confidence grow with practice.`,
      prompt: "What small step would help you repeat this good moment tomorrow?",
      provider: "local",
      model: "local-deterministic",
      tokenUsage: 0,
      latencyMs: 0,
      isFallback: true,
    };
  }
}
