import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { locationPatchSchema } from "@/lib/validation";
import { mapLocationFromDb } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson } from "@/lib/api-error";

type Params = Promise<{ id: string }>;

export async function PATCH(request: Request, { params }: { params: Params }) {
  const limited = checkRateLimit(request, "locations:update", 30, 60_000);
  if (limited) return limited;

  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const raw = await request.json();
    const parsed = locationPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return privateJson({ error: "Invalid payload." }, { status: 400 });
    }

    const prisma = await getDb();
    const updated = await prisma.location.update({
      where: { id },
      data: { active: parsed.data.active },
    });
    return privateJson(mapLocationFromDb(updated));
  } catch (err) {
    return handleApiError("PATCH /api/locations/[id]", err);
  }
}
