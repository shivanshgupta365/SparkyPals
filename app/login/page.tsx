import { redirect } from "next/navigation";

import { AuthForm } from "@/components/social/auth-form";
import { readDatabase } from "@/lib/app-db";
import { getCurrentUserFromCookies } from "@/lib/session";
import { getDefaultSurfaceLinks } from "@/lib/social";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getCurrentUserFromCookies();
  const { next } = await searchParams;
  if (user) {
    if (next === "/guardian") redirect(next);
    if (next?.startsWith("/device-activation?code=")) redirect(next);
    const db = await readDatabase();
    redirect(getDefaultSurfaceLinks(db).home);
  }

  return <AuthForm mode="login" nextPath={next} />;
}
