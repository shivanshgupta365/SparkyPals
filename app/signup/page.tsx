import { redirect } from "next/navigation";

import { AuthForm } from "@/components/social/auth-form";
import { readDatabase } from "@/lib/app-db";
import { getCurrentUserFromCookies } from "@/lib/session";
import { getDefaultSurfaceLinks } from "@/lib/social";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ intent?: string }>;
}) {
  const user = await getCurrentUserFromCookies();
  const { intent } = await searchParams;
  if (user) {
    if (intent === "guardian") redirect("/guardian");
    const db = await readDatabase();
    redirect(getDefaultSurfaceLinks(db).home);
  }

  return <AuthForm mode="signup" intent={intent === "guardian" ? "guardian" : undefined} />;
}
