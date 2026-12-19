import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { locationPatchSchema } from "@/lib/validation";
import { mapLocationFromDb } from "@/lib/prisma-mappers";

type Params = Promise<{ id: string }>;

export async function PATCH(request: Request, { params }: { params: Params }) {
  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const raw = await request.json();
    const parsed = locationPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
    }

    const prisma = await getDb();
    const updated = await prisma.location.update({
      where: { id },
      data: { active: parsed.data.active },
    });
    return NextResponse.json(mapLocationFromDb(updated));
  } catch (err) {
    console.error("PATCH /api/locations/[id] failed:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
