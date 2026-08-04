import { redirect } from "next/navigation";

import { ModerationConsole } from "@/components/moderation/moderation-console";
import { readV2State } from "@/lib/server/v2/local-state";
import { requirePageUser } from "@/lib/session";

export default async function ModerationPage() {
  const user = await requirePageUser();
  const isDevelopmentModerator = process.env.NODE_ENV !== "production" && user.id === "user-champ";
  if (!user.isAdmin && !isDevelopmentModerator) redirect("/home");
  const state = await readV2State();
  return (
    <ModerationConsole
      reports={state.reports.map((report) => ({
        id: report.id,
        category: report.category,
        status: report.status,
        createdAt: report.createdAt,
        evidenceCount: report.evidence.length,
      }))}
    />
  );
}
