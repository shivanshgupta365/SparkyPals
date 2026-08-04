import Link from "next/link";
import { redirect } from "next/navigation";

import { GuardianDashboard } from "@/components/guardian/guardian-dashboard";
import { readDatabase } from "@/lib/app-db";
import { requirePageUser } from "@/lib/session";
import {
  activeGuardianChildIds,
  isGuardianIdentity,
} from "@/lib/server/guardian-authorization";
import { readV2State } from "@/lib/server/v2/local-state";

export default async function GuardianPage() {
  const user = await requirePageUser();
  if (!isGuardianIdentity(user)) {
    redirect("/guardians?error=guardian-role-required");
  }

  const [state, database] = await Promise.all([readV2State(), readDatabase()]);
  const childIds = activeGuardianChildIds(state.consents, user.id);
  const child = database.users.find(
    (candidate) => childIds.includes(candidate.id) && candidate.role === "child",
  );

  if (!child) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f5ff] px-5 text-[#1e2757]">
        <section className="w-full max-w-xl rounded-[28px] border border-[#e0dff0] bg-white p-8 shadow-[0_18px_48px_rgba(28,35,91,0.12)]">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#6973a4]">Guardian setup</p>
          <h1 className="mt-3 text-3xl font-bold">No verified child profile is linked yet.</h1>
          <p className="mt-4 leading-7 text-[#68708f]">
            Family controls stay locked until the guardian assurance and consent flow links this
            account to a child. No child profile or default family is exposed while setup is pending.
          </p>
          <Link
            href="/guardians"
            className="mt-6 inline-flex min-h-12 items-center rounded-full bg-[#5665e9] px-6 text-sm font-bold text-white"
          >
            Return to guardian setup
          </Link>
        </section>
      </main>
    );
  }

  return <GuardianDashboard guardianName={user.name} childName={child.name} childId={child.id} />;
}
