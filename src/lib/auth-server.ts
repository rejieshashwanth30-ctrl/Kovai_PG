import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { getRoleFromSupabaseUser } from "@/utils/supabase/auth-helpers";
import type { UserRole } from "@/types/domain";

export interface AuthenticatedContext {
  user: User;
  role: UserRole;
}

/**
 * Verifies user identity against Supabase Auth server-side (getUser validates JWT signature).
 * NEVER trusts client-supplied userId, ownerId, or user_metadata.role.
 */
export async function getAuthenticatedContext(): Promise<AuthenticatedContext | null> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return null;
    return { user, role: getRoleFromSupabaseUser(user) };
  } catch {
    return null;
  }
}

export async function requireAuth(): Promise<
  { ctx: AuthenticatedContext; errorResponse: null } | { ctx: null; errorResponse: NextResponse }
> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return {
      ctx: null,
      errorResponse: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  return { ctx, errorResponse: null };
}

export async function requireRole(
  allowed: UserRole[]
): Promise<
  { ctx: AuthenticatedContext; errorResponse: null } | { ctx: null; errorResponse: NextResponse }
> {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth;
  if (!allowed.includes(auth.ctx.role)) {
    return {
      ctx: null,
      errorResponse: NextResponse.json({ error: "Forbidden." }, { status: 403 }),
    };
  }
  return auth;
}
