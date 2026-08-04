import { randomUUID } from "node:crypto";

import { updateDatabase } from "@/lib/app-db";
import { filterReflectionOutput } from "@/lib/server/ai/moderation-service";
import { getAIProvider } from "@/lib/server/ai/provider-factory";
import type { JournalReflectionOutput } from "@/lib/server/ai/provider";
import { appLog } from "@/lib/server/log";
import { getJobWithEntry } from "@/lib/server/services/journal-service";

function buildFallbackReflection(): JournalReflectionOutput {
  return {
    tone: "encouraging",
    summary: "You captured something that matters, and that awareness is a strong step forward.",
    prompt: "What one small action would help you build on this tomorrow?",
    provider: "local",
    model: "local-fallback",
    isFallback: true,
    tokenUsage: 0,
    latencyMs: 0,
  };
}

export async function processJournalReflectionJob(jobId: string) {
  try {
    const found = await getJobWithEntry(jobId);
    if (!found) {
      return;
    }

    const { job, entry } = found;
    await updateDatabase((db) => {
      const target = db.aiJobs.find((item) => item.id === jobId);
      if (!target) {
        return;
      }
      target.status = "processing";
      target.updatedAt = new Date().toISOString();
      target.error = null;
    });

    let output: JournalReflectionOutput;
    try {
      const provider = getAIProvider();
      const raw = await provider.generateJournalReflection({
        title: entry.title,
        body: entry.body,
        mood: entry.mood,
        handle: job.userId,
        ageBand: "under-16",
      });
      output = filterReflectionOutput(raw);
    } catch (error) {
      appLog.warn("Gemini generation failed, using fallback", {
        jobId,
        error: error instanceof Error ? error.message : "unknown",
      });
      output = buildFallbackReflection();
    }

    await updateDatabase((db) => {
      const target = db.aiJobs.find((item) => item.id === jobId);
      if (!target) {
        return;
      }

      const reflectionId = randomUUID();
      db.journalReflections.unshift({
        id: reflectionId,
        entryId: entry.id,
        userId: job.userId,
        tone: output.tone,
        summary: output.summary,
        prompt: output.prompt,
        createdAt: new Date().toISOString(),
      });

      target.status = "completed";
      target.result = {
        reflectionId,
        provider: output.provider ?? "unknown",
        model: output.model ?? "unknown",
        tokenUsage: output.tokenUsage ?? null,
        latencyMs: output.latencyMs ?? null,
        isFallback: Boolean(output.isFallback),
      };
      target.updatedAt = new Date().toISOString();
      target.error = null;
    });
  } catch (error) {
    appLog.error("Journal reflection job crashed", {
      jobId,
      error: error instanceof Error ? error.message : "unknown",
    });
    await updateDatabase((db) => {
      const target = db.aiJobs.find((item) => item.id === jobId);
      if (!target) {
        return;
      }
      target.status = "failed";
      target.updatedAt = new Date().toISOString();
      target.error = error instanceof Error ? error.message : "Unknown processing error";
    });
    throw error;
  }
}
