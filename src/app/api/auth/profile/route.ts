import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { mapOwnerFromDb, mapStudentFromDb } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson } from "@/lib/api-error";

const profileSyncSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    phone: z.string().trim().max(30).optional().nullable(),
    collegeId: z.string().trim().max(80).optional().nullable(),
  })
  .optional();

/**
 * Bootstraps or recovers the authenticated STUDENT's Neon PostgreSQL profile row.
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
        return privateJson({ error: "Invalid profile details." }, { status: 400 });
      }
      body = parsed.data ?? {};
    }
  } catch {
    return privateJson({ error: "Invalid request body." }, { status: 400 });
  }

  const { user, role } = auth.ctx;
  const email = (user.email ?? "").trim().toLowerCase();
  if (!email) {
    return privateJson({ error: "Authenticated account is missing an email address." }, { status: 400 });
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
      // Never auto-create Owner records via client-triggered profile sync
      const existingById = await prisma.owner.findUnique({
        where: { id: user.id },
        include: { _count: { select: { properties: true } } },
      });
      if (!existingById) {
        return privateJson(
          {
            error: "Your Owner account is not fully provisioned. Please contact Kovai PG administration.",
            code: "OWNER_NOT_PROVISIONED",
          },
          { status: 403 }
        );
      }
      if (existingById.status === "suspended") {
        return privateJson(
          { error: "This owner account is currently suspended. Please contact Kovai PG administration." },
          { status: 403 }
        );
      }
      return privateJson({ role, owner: mapOwnerFromDb(existingById), created: false });
    }

    if (role === "admin") {
      return privateJson({ role, admin: { id: user.id, email, name: resolvedName }, created: false });
    }

    // Student profile bootstrap / recovery
    const existingById = await prisma.student.findUnique({ where: { id: user.id } });
    if (existingById) {
      if (existingById.status === "suspended") {
        return privateJson(
          { error: "This student account is currently suspended. Please contact Kovai PG administration." },
          { status: 403 }
        );
      }
      return privateJson({ role, student: mapStudentFromDb(existingById), created: false });
    }

    const emailConflict = await prisma.student.findUnique({ where: { email }, select: { id: true } });
    if (emailConflict) {
      return privateJson(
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

    return privateJson({ role, student: mapStudentFromDb(created), created: true }, { status: 201 });
  } catch (err) {
    return handleApiError("POST /api/auth/profile", err, "Could not sync your profile right now.");
  }
}
