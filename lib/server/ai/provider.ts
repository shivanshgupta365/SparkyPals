export type JournalReflectionInput = {
  title: string;
  body: string;
  mood: string;
  handle: string;
  ageBand: string;
};

export type JournalReflectionOutput = {
  tone: "encouraging" | "reflective";
  summary: string;
  prompt: string;
  model?: string;
  provider?: string;
  tokenUsage?: number;
  latencyMs?: number;
  isFallback?: boolean;
};

export interface AIProvider {
  generateJournalReflection(input: JournalReflectionInput): Promise<JournalReflectionOutput>;
}
