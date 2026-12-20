import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-server";

/**
 * Authoritative server-side identity endpoint.
 * Used right after login/signup to confirm SSR cookies are established before navigating,
 * and returns role strictly from server-managed app_metadata.role.
 */
export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { user, role } = auth.ctx;
  const metaName =
    typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : user.email?.split("@")[0] ?? "User";

  return NextResponse.json(
    {
      authenticated: true,
      user: {
        id: user.id,
        email: user.email ?? "",
        name: metaName,
        role,
      },
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
