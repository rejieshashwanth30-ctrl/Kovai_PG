import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const configured = Boolean(url && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

  if (!configured) {
    return NextResponse.json({ ok: false, configured: false }, { status: 503 });
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.getUser();
    // AuthSessionMissingError is expected when unauthenticated — proves SDK + endpoint are wired cleanly
    const healthy = !error || error.name === "AuthSessionMissingError" || error.message.includes("Auth session missing");
    return NextResponse.json({
      ok: healthy,
      configured: true,
      projectHost: url ? new URL(url).hostname : null,
      authenticated: !error,
    });
  } catch (err) {
    console.error("Supabase health check failed:", err);
    return NextResponse.json({ ok: false, configured: true }, { status: 503 });
  }
}
