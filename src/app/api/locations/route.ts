import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { locationCreateSchema } from "@/lib/validation";
import { mapLocationFromDb } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson, safeId } from "@/lib/api-error";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "locations:create", 20, 60_000);
  if (limited) return limited;

  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = locationCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return privateJson(
        { error: "Invalid location details.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const prisma = await getDb();
    const existing = await prisma.location.findFirst({
      where: { OR: [{ slug: parsed.data.slug }, { name: parsed.data.name }] },
      select: { id: true },
    });
    if (existing) {
      return privateJson({ error: "Location already exists." }, { status: 409 });
    }

    const created = await prisma.location.create({
      data: {
        id: safeId("loc"),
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
    return privateJson(mapLocationFromDb(created), { status: 201 });
  } catch (err) {
    return handleApiError("POST /api/locations", err);
  }
}
