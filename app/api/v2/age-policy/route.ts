import { NextRequest, NextResponse } from "next/server";

import { ageBandSchema, regionPolicySchema } from "@sparkypals/contracts";
import { v2Error } from "@/lib/server/v2/response";

export async function GET(request: NextRequest) {
  const region = (request.nextUrl.searchParams.get("region") ?? "WW").toUpperCase();
  const requestedAgeBand = request.nextUrl.searchParams.get("ageBand") ?? "child_8_12";
  const parsedAgeBand = ageBandSchema.safeParse(requestedAgeBand);
  if (!parsedAgeBand.success) return v2Error("invalid_age_band", "The requested age band is invalid.", 400);
  if (!/^(?:[A-Z]{2}|WW)$/.test(region)) return v2Error("invalid_region", "Use a two-letter region code.", 400);
  const ageBand = parsedAgeBand.data;
  const approvedRegions = new Set(
    (process.env.APPROVED_REGIONS ?? "")
      .split(",")
      .map((entry) => entry.trim().toUpperCase())
      .filter(Boolean),
  );
  const teenSelfRegistrationRegions = new Set(
    (process.env.TEEN_SELF_REGISTRATION_REGIONS ?? "")
      .split(",")
      .map((entry) => entry.trim().toUpperCase())
      .filter(Boolean),
  );
  const unavailable =
    process.env.NODE_ENV === "production"
      ? !approvedRegions.has(region)
      : approvedRegions.size > 0 && !approvedRegions.has(region);
  const guardianRequired = ageBand === "child_8_12" || ageBand === "adult"
    ? ageBand === "child_8_12"
    : !teenSelfRegistrationRegions.has(region);

  const policy = regionPolicySchema.parse({
    region,
    ageBand,
    registration: unavailable
      ? "unavailable"
      : guardianRequired
        ? "guardian_required"
        : "self_registration",
    guardianConsentRequired: guardianRequired,
    newFriendApprovalRequired: ageBand === "child_8_12",
    newClubApprovalRequired: ageBand === "child_8_12",
    ageAssurance: ageBand === "child_8_12" ? "tokenized_vendor" : "self_declaration",
    messageRelayDays: 30,
    mediaRelayDays: 7,
    features: unavailable
      ? []
      : ["local_vault", "trusted_circle", "private_clubs", "e2ee_chat", "e2ee_rtc", "journal", "safety_reports"],
  });

  return NextResponse.json({ policy });
}
