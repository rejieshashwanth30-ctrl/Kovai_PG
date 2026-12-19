import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { savedSchema } from "@/lib/validation";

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
    // Derive studentId strictly from verified server session
    const studentId = auth.ctx.user.id;
    const studentEmail = auth.ctx.user.email ?? `${studentId}@kovaipg.invalid`;

    await prisma.student.upsert({
      where: { id: studentId },
      update: {},
      create: {
        id: studentId,
        name:
          (typeof auth.ctx.user.user_metadata?.full_name === "string" &&
            auth.ctx.user.user_metadata.full_name.trim()) ||
          "Student",
        email: studentEmail,
        requiredFacilities: [],
        status: "active",
      },
    });

    if (parsed.data.saved) {
      await prisma.savedProperty.upsert({
        where: { studentId_propertyId: { studentId, propertyId: parsed.data.propertyId } },
        update: {},
        create: { studentId, propertyId: parsed.data.propertyId },
      });
    } else {
      await prisma.savedProperty.deleteMany({
        where: { studentId, propertyId: parsed.data.propertyId },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/saved failed:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
