"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 px-6 py-20 text-white">
        <div className="mx-auto max-w-lg rounded-3xl border border-white/10 bg-white/5 p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-300">SparkyPals</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em]">Something went wrong.</h2>
          <p className="mt-3 text-sm text-slate-300">
            We logged this issue and you can safely retry now.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 rounded-full bg-[linear-gradient(135deg,#6d78ff,#3ad2ff)] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
