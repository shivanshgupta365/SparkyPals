import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireChildUser } from "@/lib/session";
import { updateV2State } from "@/lib/server/v2/local-state";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";

const actionSchema = z.object({
  action: z.enum(["approve", "reject", "block", "unlink"]),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ relationshipId: string }> },
) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  try {
    const { relationshipId } = await context.params;
    const { action } = actionSchema.parse(await request.json());
    const result = await updateV2State((state) => {
      const relationship = state.relationships.find(
        (candidate) =>
          candidate.id === relationshipId &&
          (candidate.requesterId === user.id || candidate.recipientId === user.id),
      );
      if (!relationship) return null;
      if (action === "approve" && relationship.recipientId !== user.id) {
        return { error: "recipient_required" as const };
      }
      if (action === "approve" && relationship.status !== "pending") {
        return { error: "invalid_transition" as const };
      }
      if (action === "reject" && relationship.recipientId !== user.id) {
        return { error: "recipient_required" as const };
      }
      relationship.status =
        action === "approve" ? "approved" :
          action === "reject" || action === "unlink" ? "rejected" :
            "blocked";
      relationship.updatedAt = new Date().toISOString();
      return relationship;
    });
    if (!result) return v2Error("relationship_not_found", "That trusted-circle connection was not found.", 404);
    if ("error" in result) {
      return result.error === "recipient_required"
        ? v2Error("relationship_recipient_required", "Only the recipient can approve or reject this invitation.", 403)
        : v2Error("relationship_transition_invalid", "That relationship can no longer be approved.", 409);
    }
    return NextResponse.json({ relationship: result, keyRotationRequired: action === "block" || action === "unlink" });
  } catch (error) {
    return parseJsonError(error);
  }
}
