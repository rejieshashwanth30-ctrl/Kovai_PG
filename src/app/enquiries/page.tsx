import { redirect } from "next/navigation";
import { getAuthenticatedContext } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

/**
 * Canonical role-aware /enquiries route for the shared marketplace bottom navigation.
 * Role is derived STRICTLY from server-verified Supabase Auth (`app_metadata.role`).
 */
export default async function EnquiriesRedirectPage() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    redirect("/login?next=/enquiries");
  }
  if (ctx.role === "owner" || ctx.role === "admin") {
    redirect("/owner/enquiries");
  }
  redirect("/student/enquiries");
}
