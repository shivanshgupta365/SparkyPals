import type { ConsentGrant } from "@sparkypals/contracts";

import type { AgeBand } from "@/types/dashboard";

function configuredRegions(raw = process.env.TEEN_SELF_REGISTRATION_REGIONS ?? "") {
  return new Set(
    raw
      .split(",")
      .map((entry) => entry.trim().toUpperCase())
      .filter(Boolean),
  );
}

/**
 * The legacy 11–13 band straddles the age-13 threshold, so it must be treated
 * as guardian-required until the account captures an exact policy-safe band.
 */
export function canChildSelfRegister(
  ageBand: AgeBand,
  declaredRegion = "WW",
  teenSelfRegistrationRegions = process.env.TEEN_SELF_REGISTRATION_REGIONS ?? "",
) {
  return ageBand === "14-16" && configuredRegions(teenSelfRegistrationRegions).has(declaredRegion.toUpperCase());
}

export function hasRequiredChildAccountConsent(
  consents: ConsentGrant[],
  childId: string,
) {
  return consents.some(
    (grant) =>
      grant.childId === childId &&
      grant.purpose === "account" &&
      !grant.withdrawnAt,
  );
}
