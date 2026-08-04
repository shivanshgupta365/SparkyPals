import { redirect } from "next/navigation";

import { AuthForm } from "@/components/social/auth-form";
import { readDatabase } from "@/lib/app-db";
import { getCurrentUserFromCookies } from "@/lib/session";
import { getDefaultSurfaceLinks } from "@/lib/social";

export default async function ForgotPasswordPage() {
  const user = await getCurrentUserFromCookies();
  if (user) {
    const db = await readDatabase();
    redirect(getDefaultSurfaceLinks(db).home);
  }

  return <AuthForm mode="forgot" />;
}
