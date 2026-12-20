import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { mapOwnerFromDb, mapStudentFromDb } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";

const profileSyncSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    phone: z.string().trim().max(30).optional().nullable(),
    collegeId: z.string().trim().max(80).optional().nullable(),
  })
  .optional();

function maskPhoneNumber(raw: string | null | undefined): string {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length < 4) return "+91 ••••• ••000";
  return `+91 ••••• ••${digits.slice(-3)}`;
}

/**
 * Bootstraps or recovers the authenticated user's Neon PostgreSQL profile row.
 * - Identity (`user.id`, `user.email`) and `role` come STRICTLY from verified Supabase Auth (`getUser()` + `app_metadata.role`).
 * - Never elevates roles and never overwrites an unrelated row matching the same email under a different ID.
 */
export async function POST(request: Request) {
  const limited = checkRateLimit(request, "auth:profile", 20, 60_000);
  if (limited) return limited;

  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  let body: { name?: string; phone?: string | null; collegeId?: string | null } = {};
  try {
    const text = await request.text();
    if (text) {
      const parsed = profileSyncSchema.safeParse(JSON.parse(text));
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid profile details." }, { status: 400 });
      }
      body = parsed.data ?? {};
    }
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { user, role } = auth.ctx;
  const email = (user.email ?? "").trim().toLowerCase();
  if (!email) {
    return NextResponse.json({ error: "Authenticated account is missing an email address." }, { status: 400 });
  }

  const metaName =
    typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : "";
  const resolvedName = body.name?.trim() || metaName || email.split("@")[0] || "User";
  const resolvedPhone =
    body.phone !== undefined
      ? body.phone?.trim() || null
      : typeof user.user_metadata?.phone === "string" && user.user_metadata.phone.trim()
        ? user.user_metadata.phone.trim()
        : null;

  try {
    const prisma = await getDb();

    if (role === "owner") {
      const existingById = await prisma.owner.findUnique({
        where: { id: user.id },
        include: { _count: { select: { properties: true } } },
      });
      if (existingById) {
        return NextResponse.json({ role, owner: mapOwnerFromDb(existingById), created: false });
      }

      const emailConflict = await prisma.owner.findUnique({ where: { email }, select: { id: true } });
      if (emailConflict) {
        return NextResponse.json(
          { error: "An owner profile with this email already exists. Please contact support." },
          { status: 409 }
        );
      }

      const created = await prisma.owner.create({
        data: {
          id: user.id,
          name: resolvedName,
          email,
          maskedPhone: maskPhoneNumber(resolvedPhone),
          whatsappRef: resolvedPhone ? resolvedPhone.replace(/\D/g, "").slice(-10) : "",
          verified: false,
          memberSince: new Date(),
          responseTimeLabel: "New host",
          responseRatePercent: 100,
          status: "active",
        },
        include: { _count: { select: { properties: true } } },
      });

      return NextResponse.json({ role, owner: mapOwnerFromDb(created), created: true }, { status: 201 });
    }

    if (role === "admin") {
      return NextResponse.json({ role, admin: { id: user.id, email, name: resolvedName }, created: false });
    }

    // Student profile bootstrap / recovery
    const existingById = await prisma.student.findUnique({ where: { id: user.id } });
    if (existingById) {
      return NextResponse.json({ role, student: mapStudentFromDb(existingById), created: false });
    }

    const emailConflict = await prisma.student.findUnique({ where: { email }, select: { id: true } });
    if (emailConflict) {
      return NextResponse.json(
        { error: "A student profile with this email already exists. Please contact support." },
        { status: 409 }
      );
    }

    const requestedCollegeId =
      body.collegeId !== undefined
        ? body.collegeId?.trim() || null
        : typeof user.user_metadata?.college_id === "string" && user.user_metadata.college_id.trim()
          ? user.user_metadata.college_id.trim()
          : null;

    let validCollegeId: string | null = null;
    if (requestedCollegeId) {
      const col = await prisma.college.findUnique({ where: { id: requestedCollegeId }, select: { id: true } });
      if (col) validCollegeId = col.id;
    }

    const created = await prisma.student.create({
      data: {
        id: user.id,
        name: resolvedName,
        email,
        phone: resolvedPhone,
        collegeId: validCollegeId,
        requiredFacilities: [],
        status: "active",
      },
    });

    return NextResponse.json({ role, student: mapStudentFromDb(created), created: true }, { status: 201 });
  } catch (err) {
    console.error("POST /api/auth/profile failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Could not sync your profile right now." }, { status: 500 });
  }
}
