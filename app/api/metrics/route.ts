import { timingSafeEqual } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { readDatabase } from "@/lib/app-db";

function metric(name: string, value: number) {
  return `${name} ${Number.isFinite(value) ? value : 0}`;
}

function hasValidMetricsToken(request: NextRequest) {
  const expected = process.env.METRICS_BEARER_TOKEN ?? "";
  const authorization = request.headers.get("authorization") ?? "";
  const actual = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (expected.length < 32 || actual.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

export async function GET(request: NextRequest) {
  if (!hasValidMetricsToken(request)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const db = await readDatabase();

  const lines = [
    "# HELP sparkypals_users_total Total users in SparkyPals",
    "# TYPE sparkypals_users_total gauge",
    metric("sparkypals_users_total", db.users.length),
    "# HELP sparkypals_sessions_total Active sessions",
    "# TYPE sparkypals_sessions_total gauge",
    metric("sparkypals_sessions_total", db.sessions.length),
    "# HELP sparkypals_messages_total Total server messages",
    "# TYPE sparkypals_messages_total gauge",
    metric("sparkypals_messages_total", db.messages.length),
    "# HELP sparkypals_direct_messages_total Total direct messages",
    "# TYPE sparkypals_direct_messages_total gauge",
    metric("sparkypals_direct_messages_total", db.directMessages.length),
    "# HELP sparkypals_group_messages_total Total group messages",
    "# TYPE sparkypals_group_messages_total gauge",
    metric("sparkypals_group_messages_total", db.friendGroupMessages.length),
    "# HELP sparkypals_journal_entries_total Total journal entries",
    "# TYPE sparkypals_journal_entries_total gauge",
    metric("sparkypals_journal_entries_total", db.journalEntries.length),
    "# HELP sparkypals_jobs_total Total async AI jobs",
    "# TYPE sparkypals_jobs_total gauge",
    metric("sparkypals_jobs_total", db.aiJobs.length),
    "# HELP sparkypals_jobs_queued Total queued AI jobs",
    "# TYPE sparkypals_jobs_queued gauge",
    metric("sparkypals_jobs_queued", db.aiJobs.filter((job) => job.status === "queued").length),
    "# HELP sparkypals_jobs_failed Total failed AI jobs",
    "# TYPE sparkypals_jobs_failed gauge",
    metric("sparkypals_jobs_failed", db.aiJobs.filter((job) => job.status === "failed").length),
  ];

  return new NextResponse(`${lines.join("\n")}\n`, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
