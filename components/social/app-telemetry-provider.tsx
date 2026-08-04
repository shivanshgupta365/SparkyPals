"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import posthog from "posthog-js";
import { PostHogProvider } from "posthog-js/react";

const enabled =
  process.env.NEXT_PUBLIC_POSTHOG_ENABLED === "true" &&
  Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY) &&
  Boolean(process.env.NEXT_PUBLIC_POSTHOG_HOST);

if (enabled && !posthog.__loaded) {
  posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    capture_pageview: false,
    capture_pageleave: true,
    persistence: "localStorage+cookie",
    autocapture: true,
    person_profiles: "identified_only",
  });
}
function TrackPageViews() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const query = searchParams.toString();
    posthog.capture("$pageview", {
      $current_url: query ? `${pathname}?${query}` : pathname,
    });
  }, [pathname, searchParams]);

  return null;
}

export function AppTelemetryProvider({ children }: { children: React.ReactNode }) {
  if (!enabled) {
    return <>{children}</>;
  }

  return (
    <PostHogProvider client={posthog}>
      <TrackPageViews />
      {children}
    </PostHogProvider>
  );
}
