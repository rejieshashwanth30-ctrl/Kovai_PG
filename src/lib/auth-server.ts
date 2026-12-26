import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { getRoleFromSupabaseUser } from "@/utils/supabase/auth-helpers";
import { getDb } from "@/lib/db";
import { privateJson } from "@/lib/api-error";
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
      errorResponse: privateJson({ error: "Authentication required." }, { status: 401 }),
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
      errorResponse: privateJson({ error: "Forbidden." }, { status: 403 }),
    };
  }
  return auth;
}

/**
 * Verifies authenticated session, optional allowed roles, AND active Neon account status.
 * Suspended owners/students are blocked server-side even if their JWT has not yet expired.
 * Do NOT apply to Admin endpoints intended to reactivate suspended accounts.
 */
export async function requireActiveAccount(
  allowed?: UserRole[]
): Promise<
  { ctx: AuthenticatedContext; errorResponse: null } | { ctx: null; errorResponse: NextResponse }
> {
  const auth = allowed ? await requireRole(allowed) : await requireAuth();
  if (auth.errorResponse) return auth;

  const { user, role } = auth.ctx;
  if (role === "admin") {
    return auth;
  }

  try {
    const prisma = await getDb();

    if (role === "owner") {
      const owner = await prisma.owner.findUnique({
        where: { id: user.id },
        select: { id: true, status: true },
      });
      if (!owner) {
        return {
          ctx: null,
          errorResponse: privateJson(
            { error: "Your Owner account is not fully provisioned. Please contact Kovai PG administration." },
            { status: 403 }
          ),
        };
      }
      if (owner.status === "suspended") {
        return {
          ctx: null,
          errorResponse: privateJson(
            { error: "This owner account is currently suspended. Please contact Kovai PG administration." },
            { status: 403 }
          ),
        };
      }
      // Also guard dual-role shopper row if suspended
      const shopper = await prisma.student.findUnique({
        where: { id: user.id },
        select: { status: true },
      });
      if (shopper?.status === "suspended") {
        return {
          ctx: null,
          errorResponse: privateJson(
            { error: "This account is currently suspended. Please contact Kovai PG administration." },
            { status: 403 }
          ),
        };
      }
      return auth;
    }

    // Student account check (missing row is permitted so first-time profile/enquiry bootstrap works)
    const student = await prisma.student.findUnique({
      where: { id: user.id },
      select: { status: true },
    });
    if (student?.status === "suspended") {
      return {
        ctx: null,
        errorResponse: privateJson(
          { error: "This account is currently suspended. Please contact Kovai PG administration." },
          { status: 403 }
        ),
      };
    }

    return auth;
  } catch {
    return {
      ctx: null,
      errorResponse: privateJson(
        { error: "Unable to verify account status right now. Please try again." },
        { status: 503 }
      ),
    };
  }
}
