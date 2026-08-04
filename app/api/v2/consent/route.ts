import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { consentGrantSchema } from "@sparkypals/contracts";

import { readDatabase } from "@/lib/app-db";
import { requireUser } from "@/lib/session";
import { isGuardianIdentity } from "@/lib/server/guardian-authorization";
import { readV2State, updateV2State } from "@/lib/server/v2/local-state";
import { parseJsonError } from "@/lib/server/v2/response";

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (!user) return unauthorized;
  const state = await readV2State();
  const consents = state.consents.filter(
    (grant) => grant.childId === user.id || grant.guardianId === user.id,
  );
  return NextResponse.json({
    consents:
      user.role === "child"
        ? consents.map(
            ({ id, guardianId, childId, purpose, policyVersion, issuedAt, withdrawnAt }) => ({
              id,
              guardianId,
              childId,
              purpose,
              policyVersion,
              issuedAt,
              withdrawnAt,
            }),
          )
        : consents,
  });
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (!user) return unauthorized;
  if (!isGuardianIdentity(user)) {
    return NextResponse.json(
      { error: { code: "guardian_role_required", message: "Only a guardian account can grant consent." } },
      { status: 403 },
    );
  }
  if (
    process.env.NODE_ENV === "production" ||
    process.env.ALLOW_INSECURE_DEVELOPMENT_GUARDIAN_ASSURANCE !== "true"
  ) {
    return NextResponse.json(
      {
        error: {
          code: "guardian_assurance_required",
          message: "Consent grants require a verified guardian identity and age-assurance provider. The local mock is disabled by default.",
        },
      },
      { status: 501 },
    );
  }
  try {
    const body = await request.json() as Record<string, unknown>;
    const childId = String(body.childId ?? "");
    const database = await readDatabase();
    if (!database.users.some((candidate) => candidate.id === childId && candidate.role === "child")) {
      return NextResponse.json(
        { error: { code: "child_not_found", message: "Consent must reference a child profile." } },
        { status: 404 },
      );
    }
    const grant = consentGrantSchema.parse({
      id: randomUUID(),
      guardianId: user.id,
      childId,
      purpose: body.purpose,
      policyVersion: String(body.policyVersion ?? "2026-07-beta"),
      assuranceReference: String(body.assuranceReference ?? "development-confirmation"),
      issuedAt: new Date().toISOString(),
      withdrawnAt: null,
    });
    await updateV2State((state) => state.consents.push(grant));
    return NextResponse.json({ grant }, { status: 201 });
  } catch (error) {
    return parseJsonError(error);
  }
}
