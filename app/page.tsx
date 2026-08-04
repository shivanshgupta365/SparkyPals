import { redirect } from "next/navigation";

import { PublicHome } from "@/components/social/public-home";
import { readDatabase } from "@/lib/app-db";
import { getCurrentUserFromCookies } from "@/lib/session";
import { getDefaultSurfaceLinks } from "@/lib/social";

export default async function HomePage() {
  const user = await getCurrentUserFromCookies();

  if (user) {
    const db = await readDatabase();
    redirect(getDefaultSurfaceLinks(db).home);
  }

  return <PublicHome />;
}
