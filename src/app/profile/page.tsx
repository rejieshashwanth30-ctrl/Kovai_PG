import { redirect } from "next/navigation";
import { getAuthenticatedContext } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

/**
 * Canonical role-aware /profile route.
 * Role is derived STRICTLY from server-verified Supabase Auth (`app_metadata.role`),
 * NEVER from query params like `?role=owner`.
 */
export default async function ProfileRedirectPage() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    redirect("/login?next=/profile");
  }
  if (ctx.role === "owner") {
    redirect(`/owners/${ctx.user.id}`);
  }
  if (ctx.role === "admin") {
    redirect("/admin");
  }
  redirect("/student/profile");
}
