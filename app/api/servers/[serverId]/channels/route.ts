import { NextRequest, NextResponse } from "next/server";

import { readDatabase } from "@/lib/app-db";
import { getChannelsForServer, serializeServer } from "@/lib/social";
import { requireUser } from "@/lib/session";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ serverId: string }> },
) {
  const { unauthorized } = await requireUser(request);
  if (unauthorized) {
    return unauthorized;
  }

  const { serverId } = await context.params;
  const db = await readDatabase();
  const server = db.servers.find((entry) => entry.id === serverId);

  if (!server) {
    return NextResponse.json({ error: "Server not found." }, { status: 404 });
  }

  return NextResponse.json({
    server: serializeServer(server),
    channels: getChannelsForServer(db, server.kind, server.id),
  });
}
