import { NextRequest, NextResponse } from "next/server";

import { hitRateLimit } from "@/lib/server/rate-limit";
import { captureServerEvent } from "@/lib/server/analytics";
import { getClientIp } from "@/lib/server/request";
import { createReflectionJob } from "@/lib/server/services/journal-service";
import { requireUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const ip = getClientIp(request);
  const limited = await hitRateLimit(`rl:journal:reflect:${user.id}:${ip}`, 20, 60);
  if (limited) {
    return NextResponse.json({ error: "Too many reflection requests. Try again shortly." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as { entryId?: string } | null;
  const entryId = body?.entryId ?? "";

  if (!entryId) {
    return NextResponse.json({ error: "entryId is required." }, { status: 400 });
  }

  try {
    const job = await createReflectionJob(user.id, entryId);
    await captureServerEvent({
      distinctId: user.id,
      event: "journal_reflection_queued",
    });
    return NextResponse.json(
      {
        jobId: job.jobId,
        status: "queued",
      },
      { status: 202 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not queue reflection job.";
    if (message === "Journal entry not found.") {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
