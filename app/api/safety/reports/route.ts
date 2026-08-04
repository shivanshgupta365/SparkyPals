import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { updateDatabase } from "@/lib/app-db";
import { requireUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const body = (await request.json().catch(() => null)) as
    | {
        targetType?: "message" | "user" | "server";
        targetId?: string;
        reason?: string;
        details?: string;
      }
    | null;

  if (!body?.targetType || !body?.targetId || !body?.reason) {
    return NextResponse.json(
      { error: "targetType, targetId, and reason are required." },
      { status: 400 },
    );
  }

  const report = await updateDatabase((db) => {
    const created = {
      id: randomUUID(),
      reporterId: user.id,
      targetType: body.targetType!,
      targetId: body.targetId!,
      reason: body.reason!,
      details: body.details?.trim() ?? "",
      createdAt: new Date().toISOString(),
      status: "received" as const,
    };

    db.safetyReports.unshift(created);
    return created;
  });

  return NextResponse.json({ report }, { status: 201 });
}
