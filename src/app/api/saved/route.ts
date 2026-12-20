import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { savedSchema } from "@/lib/validation";

/**
 * Legacy-compatible alias delegating strictly to authenticated user's SavedProperty rows.
 * Prefer POST /api/student/saved and DELETE /api/student/saved/[propertyId].
 */
export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = savedSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const prisma = await getDb();
    const studentId = auth.ctx.user.id;
    const email = (auth.ctx.user.email ?? "").trim().toLowerCase() || `${studentId}@kovaipg.invalid`;

    const existingStudent = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true } });
    if (!existingStudent) {
      const conflict = await prisma.student.findUnique({ where: { email }, select: { id: true } });
      if (conflict) return NextResponse.json({ error: "Profile conflict." }, { status: 409 });
      await prisma.student.create({
        data: {
          id: studentId,
          name:
            (typeof auth.ctx.user.user_metadata?.full_name === "string" &&
              auth.ctx.user.user_metadata.full_name.trim()) ||
            "Student",
          email,
          requiredFacilities: [],
          status: "active",
        },
      });
    }

    await prisma.$transaction(async (tx) => {
      if (parsed.data.saved) {
        const exists = await tx.savedProperty.findUnique({
          where: { studentId_propertyId: { studentId, propertyId: parsed.data.propertyId } },
        });
        if (!exists) {
          await tx.savedProperty.create({
            data: { studentId, propertyId: parsed.data.propertyId },
          });
          await tx.property.update({
            where: { id: parsed.data.propertyId },
            data: { savesCount: { increment: 1 } },
          });
          await tx.propertyAnalyticsEvent.create({
            data: { propertyId: parsed.data.propertyId, type: "PROPERTY_SAVE" },
          });
        }
      } else {
        const deleted = await tx.savedProperty.deleteMany({
          where: { studentId, propertyId: parsed.data.propertyId },
        });
        if (deleted.count > 0) {
          const prop = await tx.property.findUnique({
            where: { id: parsed.data.propertyId },
            select: { savesCount: true },
          });
          if (prop) {
            await tx.property.update({
              where: { id: parsed.data.propertyId },
              data: { savesCount: Math.max(0, prop.savesCount - 1) },
            });
            await tx.propertyAnalyticsEvent.create({
              data: { propertyId: parsed.data.propertyId, type: "PROPERTY_UNSAVE" },
            });
          }
        }
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/saved failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
