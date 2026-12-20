import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { studentPreferencesSchema } from "@/lib/validation";
import { mapStudentFromDb, toDbGender } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const student = await prisma.student.findUnique({ where: { id: auth.ctx.user.id } });
    return NextResponse.json(
      { student: student ? mapStudentFromDb(student) : null },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("GET /api/student/preferences failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const limited = checkRateLimit(request, "student:preferences", 20, 60_000);
  if (limited) return limited;

  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = studentPreferencesSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid preference details.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const prisma = await getDb();
    const userId = auth.ctx.user.id;
    const email = (auth.ctx.user.email ?? "").trim().toLowerCase() || `${userId}@kovaipg.invalid`;
    const metaName =
      (typeof auth.ctx.user.user_metadata?.full_name === "string" &&
        auth.ctx.user.user_metadata.full_name.trim()) ||
      email.split("@")[0] ||
      "Student";

    let validCollegeId: string | null | undefined = undefined;
    if (body.collegeId !== undefined) {
      if (!body.collegeId) {
        validCollegeId = null;
      } else {
        const col = await prisma.college.findUnique({ where: { id: body.collegeId }, select: { id: true } });
        if (!col) {
          return NextResponse.json({ error: "Selected college was not found." }, { status: 400 });
        }
        validCollegeId = col.id;
      }
    }

    const updateData: Record<string, unknown> = {};
    if (body.name !== undefined) updateData.name = body.name;
    if (body.phone !== undefined) updateData.phone = body.phone;
    if (validCollegeId !== undefined) updateData.collegeId = validCollegeId;
    if (body.preferredArea !== undefined) updateData.preferredArea = body.preferredArea || null;
    if (body.gender !== undefined) updateData.gender = body.gender ? toDbGender(body.gender) : null;
    if (body.budgetMin !== undefined) updateData.budgetMin = body.budgetMin;
    if (body.budgetMax !== undefined) updateData.budgetMax = body.budgetMax;
    if (body.preferredSharing !== undefined) updateData.preferredSharing = body.preferredSharing;
    if (body.foodPreference !== undefined) {
      updateData.foodPreference = body.foodPreference;
      updateData.foodRequired = body.foodPreference === "required";
    }
    if (body.acPreference !== undefined) updateData.acPreference = body.acPreference;
    if (body.wifiPreference !== undefined) updateData.wifiPreference = body.wifiPreference;
    if (body.maxDistanceKm !== undefined) updateData.maxDistanceKm = body.maxDistanceKm;
    if (body.requiredFacilities !== undefined) updateData.requiredFacilities = body.requiredFacilities;
    if (body.moveInMonth !== undefined) updateData.moveInMonth = body.moveInMonth;

    const existing = await prisma.student.findUnique({ where: { id: userId }, select: { id: true } });
    if (!existing) {
      const emailConflict = await prisma.student.findUnique({ where: { email }, select: { id: true } });
      if (emailConflict) {
        return NextResponse.json({ error: "Profile conflict. Please contact support." }, { status: 409 });
      }
    }

    const saved = await prisma.student.upsert({
      where: { id: userId },
      update: updateData,
      create: {
        id: userId,
        name: body.name ?? metaName,
        email,
        phone: body.phone ?? null,
        collegeId: validCollegeId ?? null,
        preferredArea: body.preferredArea ?? null,
        gender: body.gender ? toDbGender(body.gender) : null,
        budgetMin: body.budgetMin ?? null,
        budgetMax: body.budgetMax ?? null,
        preferredSharing: body.preferredSharing ?? null,
        foodPreference: body.foodPreference ?? null,
        foodRequired: body.foodPreference === "required",
        acPreference: body.acPreference ?? null,
        wifiPreference: body.wifiPreference ?? null,
        maxDistanceKm: body.maxDistanceKm ?? null,
        requiredFacilities: body.requiredFacilities ?? [],
        moveInMonth: body.moveInMonth ?? null,
        status: "active",
      },
    });

    return NextResponse.json({ student: mapStudentFromDb(saved) });
  } catch (err) {
    console.error("PATCH /api/student/preferences failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
