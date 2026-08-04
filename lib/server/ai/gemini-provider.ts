import { serverConfig } from "@/lib/server/config";
import type { AIProvider, JournalReflectionInput, JournalReflectionOutput } from "@/lib/server/ai/provider";

type GeminiResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
    tokenCount?: number;
  }>;
  usageMetadata?: {
    totalTokenCount?: number;
  };
};

function buildPrompt(input: JournalReflectionInput) {
  return [
    "You are a supportive reflection coach for children and teens.",
    "Return JSON only with keys: tone, summary, prompt.",
    "Rules:",
    "- Keep tone encouraging and age-appropriate for under-16 users.",
    "- No medical, legal, sexual, political, or contact-sharing advice.",
    "- No links or external references.",
    "- Summary max 220 chars, prompt max 140 chars.",
    `User handle: @${input.handle}, age band: ${input.ageBand}, mood: ${input.mood}.`,
    `Journal title: ${input.title}`,
    `Journal body: ${input.body}`,
  ].join("\n");
}
function parseModelText(raw: string): { tone: "encouraging" | "reflective"; summary: string; prompt: string } {
  const cleaned = raw.trim().replace(/^```json/i, "").replace(/^```/, "").replace(/```$/, "").trim();
  const parsed = JSON.parse(cleaned) as { tone?: string; summary?: string; prompt?: string };
  return {
    tone: parsed.tone === "reflective" ? "reflective" : "encouraging",
    summary: (parsed.summary ?? "").trim(),
    prompt: (parsed.prompt ?? "").trim(),
  };
}

export class GeminiProvider implements AIProvider {
  async generateJournalReflection(input: JournalReflectionInput): Promise<JournalReflectionOutput> {
    if (!serverConfig.geminiApiKey) {
      throw new Error("GEMINI_API_KEY is missing.");
    }

    const startedAt = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), serverConfig.geminiTimeoutMs);
    try {
      const response = await fetch(
        `${serverConfig.geminiApiBase}/models/${serverConfig.geminiModel}:generateContent?key=${serverConfig.geminiApiKey}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            generationConfig: {
              temperature: 0.5,
              maxOutputTokens: 240,
              responseMimeType: "application/json",
            },
            contents: [
              {
                role: "user",
                parts: [{ text: buildPrompt(input) }],
              },
            ],
          }),
          signal: controller.signal,
        },
      );

      const payload = (await response.json().catch(() => ({}))) as GeminiResponse;
      if (!response.ok) {
        throw new Error(`Gemini request failed (${response.status}).`);
      }

      const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
      if (!text.trim()) {
        throw new Error("Gemini returned an empty response.");
      }

      const parsed = parseModelText(text);
      if (!parsed.summary || !parsed.prompt) {
        throw new Error("Gemini response missing required fields.");
      }

      return {
        ...parsed,
        provider: "gemini",
        model: serverConfig.geminiModel,
        tokenUsage: payload.usageMetadata?.totalTokenCount ?? payload.candidates?.[0]?.tokenCount ?? undefined,
        latencyMs: Date.now() - startedAt,
        isFallback: false,
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
