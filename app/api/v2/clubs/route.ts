import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireChildUser } from "@/lib/session";
import { readV2State, updateV2State } from "@/lib/server/v2/local-state";
import { parseJsonError } from "@/lib/server/v2/response";
import { enforceV2RateLimit } from "@/lib/server/v2/rate-limit";

const createClubSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(280).default(""),
  channels: z.array(z.string().trim().min(1).max(40)).min(1).max(12).default(["plaza"]),
  memberIds: z.array(z.string().min(1)).max(100).default([]),
});

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const state = await readV2State();
  return NextResponse.json({ clubs: state.clubs.filter((club) => club.memberIds.includes(user.id)) });
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const limited = await enforceV2RateLimit({
    request,
    userId: user.id,
    scope: "club-create",
    limit: 5,
    windowSeconds: 60 * 60,
  });
  if (limited) return limited;
  try {
    const input = createClubSchema.parse(await request.json());
    const result = await updateV2State((state) => {
      const requestedMembers = [...new Set(input.memberIds)].filter((memberId) => memberId !== user.id);
      const invalidMemberIds = requestedMembers.filter(
        (memberId) =>
          !state.relationships.some(
            (relationship) =>
              relationship.status === "approved" &&
              ((relationship.requesterId === user.id && relationship.recipientId === memberId) ||
                (relationship.requesterId === memberId && relationship.recipientId === user.id)),
          ),
      );
      if (invalidMemberIds.length) return { invalidMemberIds };
      const club = {
        id: randomUUID(),
        ownerId: user.id,
        name: input.name,
        description: input.description,
        channelNames: [...new Set(input.channels)],
        memberIds: [user.id, ...requestedMembers],
        approvalState: process.env.NODE_ENV !== "production" || user.ageBand === "14-16"
          ? "approved" as const
          : "pending" as const,
        createdAt: new Date().toISOString(),
      };
      state.clubs.push(club);
      return { club };
    });
    if ("invalidMemberIds" in result) {
      return NextResponse.json(
        {
          error: {
            code: "club_members_not_approved",
            message: "Private clubs may only invite approved trusted-circle contacts.",
            details: { memberIds: result.invalidMemberIds },
          },
        },
        { status: 403 },
      );
    }
    const { club } = result;
    return NextResponse.json({ club }, { status: 201 });
  } catch (error) {
    return parseJsonError(error);
  }
}
