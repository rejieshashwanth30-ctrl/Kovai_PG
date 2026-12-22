import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { createAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase-admin";
import { mapAuthError } from "@/lib/auth-errors";
import { checkRateLimit } from "@/lib/rate-limit";

const ownerRegisterSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name.").max(120),
    email: z.string().trim().email("Please enter a valid email address.").max(160),
    phone: z
      .string()
      .trim()
      .max(30)
      .optional()
      .nullable()
      .refine(
        (val) => {
          if (!val) return true;
          const digits = val.replace(/\D/g, "");
          return digits.length >= 10 && digits.length <= 15;
        },
        { message: "Please enter a valid phone number (10–15 digits)." }
      ),
    password: z.string().min(8, "Password must be at least 8 characters.").max(128),
    confirmPassword: z.string().optional(),
  })
  .refine(
    (data) => data.confirmPassword === undefined || data.confirmPassword === data.password,
    { message: "Passwords do not match.", path: ["confirmPassword"] }
  );

function maskPhoneNumber(raw: string | null | undefined): string {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length < 4) return "+91 ••••• ••000";
  return `+91 ••••• ••${digits.slice(-3)}`;
}

function normalizeWhatsappRef(raw: string | null | undefined): string {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  return digits.slice(0, 15);
}

/**
 * Server-side Owner Registration endpoint.
 * Hardcodes `app_metadata: { role: "owner" }` via Supabase Admin API — NEVER accepts role from the client.
 * Atomically rolls back the Supabase Auth user if Neon Owner record creation fails.
 */
export async function POST(request: Request) {
  const limited = checkRateLimit(request, "auth:register-owner", 5, 60_000);
  if (limited) return limited;

  if (!isSupabaseAdminConfigured()) {
    console.error("Owner signup blocked: SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY not configured.");
    return NextResponse.json(
      {
        error: "Owner accounts are currently provisioned by Kovai PG administration.",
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
    const prisma = await getDb();

    // Prevent duplicate owner records BEFORE creating an Auth account.
    // Note: Zod strips any client-supplied `role` or `ownerId`; both are ignored.
    const existingOwner = await prisma.owner.findUnique({ where: { email }, select: { id: true } });
    if (existingOwner) {
      return NextResponse.json(
        { error: "An Owner account with this email already exists. Please sign in instead." },
        { status: 409 }
      );
    }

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
      const isDuplicate =
        error?.message?.toLowerCase().includes("already") || error?.code === "email_exists";
      return NextResponse.json(
        {
          error: isDuplicate
            ? "An account with this email already exists. Please sign in instead. If this email should be used for an Owner account, contact Kovai PG administration."
            : mapAuthError(error, "Could not create your owner account. Please try again."),
        },
        { status: isDuplicate ? 409 : 400 }
      );
    }

    try {
      await prisma.owner.create({
        data: {
          id: data.user.id,
          name: body.name,
          email,
          maskedPhone: maskPhoneNumber(cleanPhone),
          whatsappRef: normalizeWhatsappRef(cleanPhone),
          verified: false,
          memberSince: new Date(),
          responseTimeLabel: "New host",
          responseRatePercent: 100,
          status: "active",
        },
      });
    } catch (dbErr) {
      // Roll back Auth user so we never leave a half-provisioned Owner account
      console.error("Owner Neon creation failed, rolling back Auth user:", dbErr instanceof Error ? dbErr.name : "DB_ERROR");
      await admin.auth.admin.deleteUser(data.user.id).catch(() => {});
      const isUniqueViolation =
        typeof dbErr === "object" &&
        dbErr !== null &&
        "code" in dbErr &&
        (dbErr as { code?: unknown }).code === "P2002";
      if (isUniqueViolation) {
        return NextResponse.json(
          { error: "An Owner account with this email already exists. Please sign in instead." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Could not finish creating your owner account. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, profileSynced: true }, { status: 201 });
  } catch (err) {
    console.error("POST /api/auth/register-owner failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
