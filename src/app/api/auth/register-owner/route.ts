import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { createAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase-admin";
import { mapAuthError } from "@/lib/auth-errors";
import { checkRateLimit } from "@/lib/rate-limit";

const ownerRegisterSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  email: z.string().trim().email("Please enter a valid email address.").max(160),
  phone: z.string().trim().max(30).optional().nullable(),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
});

function maskPhoneNumber(raw: string | null | undefined): string {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length < 4) return "+91 ••••• ••000";
  return `+91 ••••• ••${digits.slice(-3)}`;
}

/**
 * Server-side Owner Registration endpoint.
 * Hardcodes `app_metadata: { role: "owner" }` via Supabase Admin API — NEVER accepts role from the client.
 * Requires server-only SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY.
 */
export async function POST(request: Request) {
  const limited = checkRateLimit(request, "auth:register-owner", 5, 60_000);
  if (limited) return limited;

  if (!isSupabaseAdminConfigured()) {
    console.error("Owner signup blocked: SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY not configured.");
    return NextResponse.json(
      {
        error:
          "Owner self-registration is temporarily unavailable. Please contact the platform administrator.",
        code: "OWNER_PROVISIONING_UNAVAILABLE",
      },
      { status: 503 }
    );
  }

  let body: z.infer<typeof ownerRegisterSchema>;
  try {
    const raw = await request.json();
    const parsed = ownerRegisterSchema.safeParse(raw);
    if (!parsed.success) {
      const firstErr =
        Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Please check your registration details.";
      return NextResponse.json({ error: firstErr }, { status: 400 });
    }
    body = parsed.data;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const email = body.email.toLowerCase();
  const cleanPhone = body.phone?.trim() || null;

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: body.password,
      email_confirm: true,
      user_metadata: {
        full_name: body.name,
        phone: cleanPhone,
      },
      app_metadata: {
        role: "owner",
      },
    });

    if (error || !data.user) {
      const status =
        error?.message?.toLowerCase().includes("already") || error?.code === "email_exists"
          ? 409
          : 400;
      return NextResponse.json(
        { error: mapAuthError(error, "Could not create your owner account. Please try again.") },
        { status }
      );
    }

    // Create Neon owner row best-effort (login recovery in POST /api/auth/profile handles transient DB errors)
    let profileSynced = false;
    try {
      const prisma = await getDb();
      const emailConflict = await prisma.owner.findUnique({ where: { email }, select: { id: true } });
      if (!emailConflict) {
        await prisma.owner.create({
          data: {
            id: data.user.id,
            name: body.name,
            email,
            maskedPhone: maskPhoneNumber(cleanPhone),
            whatsappRef: cleanPhone ? cleanPhone.replace(/\D/g, "").slice(-10) : "",
            verified: false,
            memberSince: new Date(),
            responseTimeLabel: "New host",
            responseRatePercent: 100,
            status: "active",
          },
        });
        profileSynced = true;
      }
    } catch (dbErr) {
      console.error("Owner Neon profile sync deferred:", dbErr instanceof Error ? dbErr.name : "DB_ERROR");
    }

    return NextResponse.json({ ok: true, profileSynced }, { status: 201 });
  } catch (err) {
    console.error("POST /api/auth/register-owner failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
