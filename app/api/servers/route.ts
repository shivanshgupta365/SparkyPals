import { NextRequest, NextResponse } from "next/server";

import { readDatabase } from "@/lib/app-db";
import { getServersByKind } from "@/lib/social";
import { requireUser } from "@/lib/session";
import type { ServerKind } from "@/types/dashboard";

export async function GET(request: NextRequest) {
  const { unauthorized } = await requireUser(request);
  if (unauthorized) {
    return unauthorized;
  }

  const kind = request.nextUrl.searchParams.get("kind") as ServerKind | null;
  if (kind !== "chat" && kind !== "voice" && kind !== "video") {
    return NextResponse.json({ error: "Invalid server kind." }, { status: 400 });
  }

  const db = await readDatabase();
  return NextResponse.json({ servers: getServersByKind(db, kind) });
}
