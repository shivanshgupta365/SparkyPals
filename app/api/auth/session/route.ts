import { NextRequest, NextResponse } from "next/server";

import { getAuthenticatedUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  return NextResponse.json({ user });
}
