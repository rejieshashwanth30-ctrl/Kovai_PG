import { NextResponse } from "next/server";
import { isSupabaseAdminConfigured } from "@/lib/supabase-admin";

/**
 * Exposes non-sensitive auth capability flags so the UI knows whether
 * server-side owner role provisioning and Google OAuth are enabled.
 */
export async function GET() {
  const ownerProvisioningEnabled = isSupabaseAdminConfigured();
  let googleOAuthEnabled = false;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (url && publishableKey) {
    try {
      const res = await fetch(`${url}/auth/v1/settings`, {
        headers: { apikey: publishableKey },
        next: { revalidate: 300 },
      });
      if (res.ok) {
        const settings = (await res.json()) as { external?: { google?: boolean } };
        googleOAuthEnabled = Boolean(settings.external?.google);
      }
    } catch {
      googleOAuthEnabled = false;
    }
  }

  return NextResponse.json(
    { ownerProvisioningEnabled, googleOAuthEnabled },
    { headers: { "Cache-Control": "no-store" } }
  );
}
