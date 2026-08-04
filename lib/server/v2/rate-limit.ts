import { hitRateLimit } from "@/lib/server/rate-limit";
import { getClientIp } from "@/lib/server/request";
import { v2Error } from "@/lib/server/v2/response";

export async function enforceV2RateLimit(input: {
  request: Request;
  userId?: string | null;
  scope: string;
  limit: number;
  windowSeconds: number;
}) {
  const ip = getClientIp(input.request);
  const [userLimited, ipLimited] = await Promise.all([
    input.userId
      ? hitRateLimit(`rl:v2:${input.scope}:user:${input.userId}`, input.limit, input.windowSeconds)
      : Promise.resolve(false),
    hitRateLimit(`rl:v2:${input.scope}:ip:${ip}`, input.limit * 3, input.windowSeconds),
  ]);
  return userLimited || ipLimited
    ? v2Error(
        "rate_limited",
        "Too many requests. Please wait before trying again.",
        429,
        { retryAfterSeconds: input.windowSeconds },
      )
    : null;
}
