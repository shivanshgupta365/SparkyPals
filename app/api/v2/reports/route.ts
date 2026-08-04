import { NextRequest, NextResponse } from "next/server";

import { safetyReportBundleSchema } from "@sparkypals/contracts";

import { requireChildUser } from "@/lib/session";
import { readV2State, updateV2State } from "@/lib/server/v2/local-state";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";
import { enforceV2RateLimit } from "@/lib/server/v2/rate-limit";

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const state = await readV2State();
  return NextResponse.json({
    reports: state.reports
      .filter((report) => report.reporterId === user.id)
      .map(({ id, category, status, createdAt }) => ({ id, category, status, createdAt })),
  });
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const limited = await enforceV2RateLimit({
    request,
    userId: user.id,
    scope: "report-submit",
    limit: 8,
    windowSeconds: 60 * 60,
  });
  if (limited) return limited;
  try {
    const bundle = safetyReportBundleSchema.parse(await request.json());
    if (bundle.reporterId !== user.id) {
      return v2Error("reporter_mismatch", "Reporter identity does not match the active session.", 403);
    }
    if (bundle.targetUserId === user.id) {
      return v2Error("invalid_report_target", "A safety report cannot target its reporter.", 400);
    }
    if (new Date(bundle.childConfirmedAt).getTime() > Date.now() + 5 * 60 * 1000) {
      return v2Error("invalid_confirmation_time", "The report confirmation time cannot be in the future.", 400);
    }
    const createdAt = new Date().toISOString();
    const result = await updateV2State((state) => {
      const existing = state.reports.find((report) => report.id === bundle.id);
      if (existing) {
        return existing.reporterId === user.id
          ? { kind: "duplicate" as const, report: existing }
          : { kind: "collision" as const };
      }
      state.reports.push({ ...bundle, status: "received", createdAt });
      return { kind: "created" as const };
    });
    if (result.kind === "collision") {
      return v2Error("report_id_conflict", "That report ID is already in use.", 409);
    }
    if (result.kind === "duplicate") {
      return NextResponse.json({
        id: result.report.id,
        status: result.report.status,
        createdAt: result.report.createdAt,
        duplicate: true,
      });
    }
    return NextResponse.json({ id: bundle.id, status: "received", createdAt }, { status: 201 });
  } catch (error) {
    return parseJsonError(error);
  }
}
