import { Worker } from "bullmq";

import { processJournalReflectionJob } from "@/lib/server/jobs/process-journal-reflection";
import { appLog } from "@/lib/server/log";
import { JOURNAL_REFLECTION_QUEUE } from "@/lib/server/queue/journal-reflection-queue";
import { getRedis } from "@/lib/server/queue/redis";
import { updateV2State } from "@/lib/server/v2/local-state";
import { keepRelayObject } from "@/lib/server/v2/relay-retention";

async function startWorker() {
  const redis = getRedis();
  if (!redis) {
    appLog.error("Worker startup failed: VALKEY_URL/REDIS_URL is missing.");
    process.exit(1);
  }

  const worker = new Worker(
    JOURNAL_REFLECTION_QUEUE,
    async (job) => {
      const jobId = String(job.data.jobId ?? "");
      if (!jobId) {
        throw new Error("Missing jobId");
      }
      await processJournalReflectionJob(jobId);
    },
    {
      connection: redis,
      concurrency: 4,
    },
  );

  worker.on("ready", () => {
    appLog.info("Journal reflection worker ready", { queue: JOURNAL_REFLECTION_QUEUE });
  });

  worker.on("failed", (job, error) => {
    appLog.error("Journal reflection job failed", {
      jobId: job?.id,
      error: error.message,
    });
  });

  const relayCleanupTimer = setInterval(() => {
    void updateV2State((state) => {
      state.relayObjects = state.relayObjects.filter((relayObject) => keepRelayObject(relayObject));
    }).catch((error) => {
      appLog.error("Encrypted relay metadata cleanup failed", {
        error: error instanceof Error ? error.message : "unknown",
      });
    });
  }, 60_000);
  relayCleanupTimer.unref();

  process.on("SIGTERM", async () => {
    clearInterval(relayCleanupTimer);
    await worker.close();
    process.exit(0);
  });
}

void startWorker();
