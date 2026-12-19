import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { locationCreateSchema } from "@/lib/validation";
import { mapLocationFromDb } from "@/lib/prisma-mappers";

export async function POST(request: Request) {
  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = locationCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid location details.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const prisma = await getDb();
    const existing = await prisma.location.findFirst({
      where: { OR: [{ slug: parsed.data.slug }, { name: parsed.data.name }] },
    });
    if (existing) {
      return NextResponse.json({ error: "Location already exists." }, { status: 409 });
    }

    const created = await prisma.location.create({
      data: {
        id: `loc-${Date.now().toString(36)}`,
        name: parsed.data.name,
        slug: parsed.data.slug,
        city: parsed.data.city,
        pincode: parsed.data.pincode,
        lat: parsed.data.coordinates.lat,
        lng: parsed.data.coordinates.lng,
        landmarks: parsed.data.landmarks,
        active: parsed.data.active,
      },
    });
    return NextResponse.json(mapLocationFromDb(created), { status: 201 });
  } catch (err) {
    console.error("POST /api/locations failed:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
