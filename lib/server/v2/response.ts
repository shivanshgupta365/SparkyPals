import { NextResponse } from "next/server";

export function v2Error(code: string, message: string, status: number, details?: Record<string, unknown>) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        requestId: crypto.randomUUID(),
        ...(details ? { details } : {}),
      },
    },
    { status },
  );
}

export function parseJsonError(error: unknown) {
  return v2Error(
    "invalid_request",
    "The request did not match the current SparkyPals contract.",
    400,
    { reason: error instanceof Error ? error.message : "Unknown validation error" },
  );
}
