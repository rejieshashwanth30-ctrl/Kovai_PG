import type { User } from "@supabase/supabase-js";
import type { UserRole } from "@/types/domain";

/**
 * Extracts authorization role strictly from server-managed `app_metadata`.
 * NEVER trust `user_metadata` for authorization because users can edit it.
 */
export function getRoleFromSupabaseUser(user: User | null | undefined): UserRole {
  const raw = user?.app_metadata?.role;
  if (raw === "admin" || raw === "owner" || raw === "student") {
    return raw;
  }
  return "student";
}
