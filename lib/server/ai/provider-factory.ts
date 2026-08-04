import { serverConfig } from "@/lib/server/config";
import { GeminiProvider } from "@/lib/server/ai/gemini-provider";
import { LocalReflectionProvider } from "@/lib/server/ai/local-provider";
import type { AIProvider } from "@/lib/server/ai/provider";

let provider: AIProvider | null = null;

export function getAIProvider(): AIProvider {
  if (provider) {
    return provider;
  }

  provider = serverConfig.aiProvider === "gemini" ? new GeminiProvider() : new LocalReflectionProvider();
  return provider;
}
