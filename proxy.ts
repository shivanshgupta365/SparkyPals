import { NextRequest, NextResponse } from "next/server";

import { productionApiBlock } from "@/lib/server/production-api-policy";

function allowedDesktopOrigins() {
  const configured = (process.env.DESKTOP_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  return new Set([
    "tauri://localhost",
    "http://tauri.localhost",
    ...(process.env.NODE_ENV !== "production"
      ? ["http://localhost:1420", "http://127.0.0.1:1420"]
      : []),
    ...configured,
  ]);
}

function applyDesktopCors(response: NextResponse, origin: string | null) {
  if (origin && allowedDesktopOrigins().has(origin)) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Access-Control-Allow-Credentials", "true");
    response.headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
    response.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    response.headers.append("Vary", "Origin");
  }
  return response;
}

export function proxy(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && !allowedDesktopOrigins().has(origin) && process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: { code: "origin_not_allowed", message: "This desktop origin is not allowed." } },
      { status: 403 },
    );
  }
  if (request.method === "OPTIONS") {
    return applyDesktopCors(new NextResponse(null, { status: 204 }), origin);
  }

  if (process.env.NODE_ENV !== "production") return applyDesktopCors(NextResponse.next(), origin);

  const block = productionApiBlock(request.nextUrl.pathname);
  if (block) {
    return applyDesktopCors(NextResponse.json(
      {
        error: {
          code: block.code,
          message: block.message,
        },
      },
      { status: block.status },
    ), origin);
  }

  return applyDesktopCors(NextResponse.next(), origin);
}

export const config = {
  matcher: ["/api/:path*"],
};
