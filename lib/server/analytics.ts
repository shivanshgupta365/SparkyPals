import { PostHog } from "posthog-node";

import { serverConfig } from "@/lib/server/config";
import { appLog } from "@/lib/server/log";

let posthogClient: PostHog | null = null;

function getPosthogClient() {
  if (!serverConfig.posthogEnabled || !serverConfig.posthogKey || !serverConfig.posthogHost) {
    return null;
  }

  if (!posthogClient) {
    posthogClient = new PostHog(serverConfig.posthogKey, {
      host: serverConfig.posthogHost,
      flushAt: 1,
      flushInterval: 0,
    });
  }

  return posthogClient;
}

export async function captureServerEvent(input: {
  distinctId: string;
  event: string;
  properties?: Record<string, unknown>;
}) {
  // Child product actions are intentionally not sent to behavioural analytics.
  // This boundary is reserved for coarse, non-user operational telemetry.
  if (!input.event.startsWith("operational_")) {
    return;
  }
  const client = getPosthogClient();
  if (!client) {
    return;
  }

  try {
    await client.capture({
      distinctId: "sparkypals-service",
      event: input.event,
      properties: input.properties,
    });
  } catch (error) {
    appLog.warn("posthog capture failed", {
      event: input.event,
      error: error instanceof Error ? error.message : "unknown",
    });
  }
}

export async function shutdownAnalytics() {
  if (!posthogClient) {
    return;
  }
  await posthogClient.shutdown();
}
