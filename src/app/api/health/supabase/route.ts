import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const configured = Boolean(url && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

  if (!configured) {
    return NextResponse.json(
      { ok: false },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.getUser();
    // AuthSessionMissingError is expected when unauthenticated — proves SDK + endpoint are wired cleanly
    const healthy =
      !error ||
      error.name === "AuthSessionMissingError" ||
      error.message.includes("Auth session missing");

    return NextResponse.json(
      { ok: healthy },
      { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("Supabase health check failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json(
      { ok: false },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
