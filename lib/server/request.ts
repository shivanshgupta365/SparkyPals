import { NextRequest } from "next/server";

import { serverConfig } from "@/lib/server/config";

export function getClientIp(
  request: Request | NextRequest,
  trustProxyHeaders = serverConfig.trustProxyHeaders,
): string {
  if (!trustProxyHeaders) {
    return "untrusted-proxy";
  }
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "unknown";
}
