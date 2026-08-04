import type { ConsentGrant } from "@sparkypals/contracts";

import type { AuthUser } from "@/types/dashboard";

type GuardianIdentity = Pick<AuthUser, "id" | "role">;

export function isGuardianIdentity(user: GuardianIdentity) {
  return user.role === "guardian" || user.role === "admin";
}

export function hasActiveGuardianship(
  consents: ConsentGrant[],
  guardianId: string,
  childId: string,
) {
  return consents.some(
    (grant) =>
      grant.guardianId === guardianId &&
      grant.childId === childId &&
      grant.purpose === "account" &&
      !grant.withdrawnAt,
  );
}

export function activeGuardianChildIds(consents: ConsentGrant[], guardianId: string) {
  return [
    ...new Set(
      consents
        .filter(
          (grant) =>
            grant.guardianId === guardianId &&
            grant.purpose === "account" &&
            !grant.withdrawnAt,
        )
        .map((grant) => grant.childId),
    ),
  ];
}
