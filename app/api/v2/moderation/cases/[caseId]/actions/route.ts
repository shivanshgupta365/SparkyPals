import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/session";
import { updateV2State } from "@/lib/server/v2/local-state";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";

const moderationActionSchema = z.object({
  action: z.enum(["warning", "contact_separation", "temporary_restriction", "club_removal", "suspension", "escalation"]),
  reason: z.string().trim().min(10).max(2000),
  scope: z.string().trim().min(1).max(240).default("reported relationship"),
  reversible: z.boolean().default(true),
});

export async function POST(request: NextRequest, context: { params: Promise<{ caseId: string }> }) {
  const { user, unauthorized } = await requireUser(request);
  if (!user) return unauthorized;
  const isDevelopmentModerator = process.env.NODE_ENV !== "production" && user.id === "user-champ";
  if (!user.isAdmin && !isDevelopmentModerator) {
    return v2Error("moderator_required", "A scoped moderator session is required.", 403);
  }
  try {
    const { caseId } = await context.params;
    const input = moderationActionSchema.parse(await request.json());
    const action = await updateV2State((state) => {
      const report = state.reports.find((candidate) => candidate.id === caseId);
      if (!report) return null;
      const recorded = {
        id: randomUUID(),
        caseId,
        actorId: user.id,
        ...input,
        createdAt: new Date().toISOString(),
      };
      state.moderationActions.push(recorded);
      report.status = input.action === "escalation" ? "reviewing" : "closed";
      return recorded;
    });
    if (!action) {
      return v2Error("case_not_found", "A moderation action requires an existing report case.", 404);
    }
    return NextResponse.json({ action, auditRecorded: true }, { status: 201 });
  } catch (error) {
    return parseJsonError(error);
  }
}
