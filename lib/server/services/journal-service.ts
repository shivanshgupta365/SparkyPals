import { randomUUID } from "node:crypto";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { enqueueJournalReflectionJob } from "@/lib/server/queue/journal-reflection-queue";
import type { AiJobRecord, JournalEntryRecord, JournalReflectionRecord } from "@/types/backend";
import type { JournalReflectionJob } from "@/types/dashboard";

type JobPayload = {
  entryId: string;
};

export async function createReflectionJob(userId: string, entryId: string): Promise<JournalReflectionJob> {
  const job = await updateDatabase((db) => {
    const entry = db.journalEntries.find((item) => item.id === entryId && item.userId === userId);
    if (!entry) {
      return null;
    }

    const queuedJob: AiJobRecord = {
      id: randomUUID(),
      userId,
      type: "journal_reflection",
      status: "queued",
      payload: { entryId },
      result: null,
      error: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.aiJobs.unshift(queuedJob);
    return queuedJob;
  });

  if (!job) {
    throw new Error("Journal entry not found.");
  }

  const queued = await enqueueJournalReflectionJob({ jobId: job.id });
  if (!queued) {
    void import("@/lib/server/jobs/process-journal-reflection").then(({ processJournalReflectionJob }) =>
      processJournalReflectionJob(job.id),
    );
  }

  return {
    jobId: job.id,
    status: job.status,
  };
}
function toJournalJobResponse(
  job: AiJobRecord,
  reflection?: JournalReflectionRecord,
): JournalReflectionJob {
  return {
    jobId: job.id,
    status: job.status,
    reflection,
    error: job.error ?? undefined,
  };
}

export async function getReflectionJob(userId: string, jobId: string): Promise<JournalReflectionJob | null> {
  const db = await readDatabase();
  const job = db.aiJobs.find((item) => item.id === jobId && item.userId === userId && item.type === "journal_reflection");
  if (!job) {
    return null;
  }

  const resultReflectionId = typeof job.result?.reflectionId === "string" ? job.result.reflectionId : "";
  const reflection =
    resultReflectionId
      ? db.journalReflections.find((item) => item.id === resultReflectionId && item.userId === userId)
      : undefined;

  return toJournalJobResponse(job, reflection);
}

export async function getJobWithEntry(jobId: string): Promise<{
  job: AiJobRecord;
  entry: JournalEntryRecord;
} | null> {
  const db = await readDatabase();
  const job = db.aiJobs.find((item) => item.id === jobId && item.type === "journal_reflection");
  if (!job) {
    return null;
  }

  const payload = job.payload as JobPayload;
  const entryId = payload.entryId;
  if (!entryId) {
    return null;
  }

  const entry = db.journalEntries.find((item) => item.id === entryId && item.userId === job.userId);
  if (!entry) {
    return null;
  }

  return { job, entry };
}
