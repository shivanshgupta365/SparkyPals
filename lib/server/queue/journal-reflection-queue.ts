import { Queue } from "bullmq";

import { getRedis } from "@/lib/server/queue/redis";
import { appLog } from "@/lib/server/log";

export const JOURNAL_REFLECTION_QUEUE = "journal_reflection_queue";

export type JournalReflectionJobPayload = {
  jobId: string;
};

let queue: Queue<JournalReflectionJobPayload> | null = null;

export function getJournalReflectionQueue() {
  const redis = getRedis();
  if (!redis) {
    return null;
  }

  if (!queue) {
    queue = new Queue<JournalReflectionJobPayload>(JOURNAL_REFLECTION_QUEUE, {
      connection: redis,
      defaultJobOptions: {
        removeOnComplete: 200,
        removeOnFail: 300,
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 1_000,
        },
      },
    });
  }

  return queue;
}
export async function enqueueJournalReflectionJob(payload: JournalReflectionJobPayload) {
  const journalQueue = getJournalReflectionQueue();
  if (!journalQueue) {
    appLog.warn("Redis unavailable; queueing skipped", { payload });
    return false;
  }

  await journalQueue.add(`journal-reflection-${payload.jobId}`, payload, {
    jobId: payload.jobId,
  });
  return true;
}
