import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireActiveAccount, requireAuth } from "@/lib/auth-server";
import { mapPropertyFromDb, toPublicProperty } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";
import { getPrismaErrorCode, handleApiError, privateJson } from "@/lib/api-error";

const saveBodySchema = z.object({
  propertyId: z.string().trim().min(1).max(80),
});

async function ensureStudentRow(
  prisma: Awaited<ReturnType<typeof getDb>>,
  user: { id: string; email?: string; user_metadata?: Record<string, unknown> }
): Promise<{ id: string } | { conflict: true } | { suspended: true }> {
  const email = (user.email ?? "").trim().toLowerCase() || `${user.id}@kovaipg.invalid`;
  const name =
    (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim().slice(0, 120)) ||
    email.split("@")[0] ||
    "Student";

  const existing = await prisma.student.findUnique({ where: { id: user.id }, select: { id: true, status: true } });
  if (existing) {
    return existing.status === "suspended" ? { suspended: true } : { id: existing.id };
  }

  const emailConflict = await prisma.student.findUnique({ where: { email }, select: { id: true } });
  if (emailConflict) return { conflict: true };

  try {
    await prisma.student.create({
      data: {
        id: user.id,
        name,
        email,
        requiredFacilities: [],
        status: "active",
      },
    });
  } catch (err) {
    if (getPrismaErrorCode(err) !== "P2002") throw err;
  }
  return { id: user.id };
}

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const savedRows = await prisma.savedProperty.findMany({
      where: { studentId: auth.ctx.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        property: {
          include: {
            rooms: true,
            images: true,
            nearbyColleges: { include: { college: true } },
            reviews: true,
          },
        },
      },
    });

    const visible = savedRows.filter(
      (r) =>
        r.property.verificationStatus === "verified" &&
        (r.property.listingStatus === "active" || r.property.listingStatus === "full")
    );

    return privateJson({
      savedIds: visible.map((r) => r.propertyId),
      properties: visible.map((r) => {
        const mapped = mapPropertyFromDb(r.property);
        const canSeeInternal =
          auth.ctx.role === "admin" || r.property.ownerId === auth.ctx.user.id;
        return canSeeInternal ? mapped : toPublicProperty(mapped);
      }),
    });
  } catch (err) {
    return handleApiError("GET /api/student/saved", err);
  }
}

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "student:saved:add", 30, 60_000);
  if (limited) return limited;

  const auth = await requireActiveAccount();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = saveBodySchema.safeParse(raw);
    if (!parsed.success) {
      return privateJson({ error: "Invalid property ID." }, { status: 400 });
    }

    const prisma = await getDb();
    const property = await prisma.property.findUnique({
      where: { id: parsed.data.propertyId },
      select: { id: true, listingStatus: true, verificationStatus: true },
    });
    if (
      !property ||
      property.verificationStatus !== "verified" ||
      (property.listingStatus !== "active" && property.listingStatus !== "full")
    ) {
      return privateJson({ error: "Property not found." }, { status: 404 });
    }

    // NEVER trust studentId from request body
    const studentRes = await ensureStudentRow(prisma, auth.ctx.user);
    if ("conflict" in studentRes) {
      return privateJson({ error: "Profile conflict. Please contact support." }, { status: 409 });
    }
    if ("suspended" in studentRes) {
      return privateJson({ error: "This account is currently suspended." }, { status: 403 });
    }
    const studentId = studentRes.id;

    let created = false;
    try {
      created = await prisma.$transaction(async (tx) => {
        const existing = await tx.savedProperty.findUnique({
          where: { studentId_propertyId: { studentId, propertyId: property.id } },
        });
        if (existing) return false;

        await tx.savedProperty.create({
          data: { studentId, propertyId: property.id },
        });
        await tx.property.update({
          where: { id: property.id },
          data: { savesCount: { increment: 1 } },
        });
        await tx.propertyAnalyticsEvent.create({
          data: { propertyId: property.id, type: "PROPERTY_SAVE" },
        });
        return true;
      });
    } catch (txErr) {
      // Safe race handling for concurrent double-save requests
      if (getPrismaErrorCode(txErr) === "P2002") {
        created = false;
      } else {
        throw txErr;
      }
    }

    return privateJson(
      { ok: true, propertyId: property.id, saved: true, alreadySaved: !created },
      { status: created ? 201 : 200 }
    );
  } catch (err) {
    return handleApiError("POST /api/student/saved", err);
  }
}
