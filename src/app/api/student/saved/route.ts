import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { mapPropertyFromDb } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";

const saveBodySchema = z.object({
  propertyId: z.string().trim().min(1).max(80),
});

async function ensureStudentRow(prisma: Awaited<ReturnType<typeof getDb>>, user: { id: string; email?: string; user_metadata?: Record<string, unknown> }) {
  const email = (user.email ?? "").trim().toLowerCase() || `${user.id}@kovaipg.invalid`;
  const name =
    (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()) ||
    email.split("@")[0] ||
    "Student";

  const existing = await prisma.student.findUnique({ where: { id: user.id }, select: { id: true } });
  if (existing) return existing.id;

  const emailConflict = await prisma.student.findUnique({ where: { email }, select: { id: true } });
  if (emailConflict) return null;

  await prisma.student.create({
    data: {
      id: user.id,
      name,
      email,
      requiredFacilities: [],
      status: "active",
    },
  });
  return user.id;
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

    return NextResponse.json(
      {
        savedIds: visible.map((r) => r.propertyId),
        properties: visible.map((r) => mapPropertyFromDb(r.property)),
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("GET /api/student/saved failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "student:saved:add", 30, 60_000);
  if (limited) return limited;

  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = saveBodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid property ID." }, { status: 400 });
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
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    // NEVER trust studentId from request body
    const studentId = await ensureStudentRow(prisma, auth.ctx.user);
    if (!studentId) {
      return NextResponse.json({ error: "Profile conflict. Please contact support." }, { status: 409 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.savedProperty.findUnique({
        where: { studentId_propertyId: { studentId, propertyId: property.id } },
      });
      if (existing) {
        return { created: false };
      }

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
      return { created: true };
    });

    return NextResponse.json(
      { ok: true, propertyId: property.id, saved: true, alreadySaved: !result.created },
      { status: result.created ? 201 : 200 }
    );
  } catch (err) {
    console.error("POST /api/student/saved failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
