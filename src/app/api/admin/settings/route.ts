import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { handleApiError, privateJson } from "@/lib/api-error";
import { checkRateLimit } from "@/lib/rate-limit";

const platformSettingsSchema = z.object({
  cityLabel: z.string().trim().min(2, "Enter a city name.").max(60),
  staleAvailabilityDays: z.number().int().min(1).max(180),
});

export async function GET() {
  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const row = await prisma.platformSetting.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default", cityLabel: "Coimbatore", staleAvailabilityDays: 14 },
    });
    return privateJson({
      cityLabel: row.cityLabel,
      staleAvailabilityDays: row.staleAvailabilityDays,
      updatedAt: row.updatedAt.toISOString(),
    });
  } catch (err) {
    return handleApiError("GET /api/admin/settings", err);
  }
}

export async function PATCH(request: Request) {
  const limited = checkRateLimit(request, "admin:settings:patch", 20, 60_000);
  if (limited) return limited;

  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = platformSettingsSchema.safeParse(raw);
    if (!parsed.success) {
      return privateJson(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings." },
        { status: 400 }
      );
    }

    const prisma = await getDb();
    const updated = await prisma.platformSetting.upsert({
      where: { id: "default" },
      update: {
        cityLabel: parsed.data.cityLabel,
        staleAvailabilityDays: parsed.data.staleAvailabilityDays,
      },
      create: {
        id: "default",
        cityLabel: parsed.data.cityLabel,
        staleAvailabilityDays: parsed.data.staleAvailabilityDays,
      },
    });

    return privateJson({
      cityLabel: updated.cityLabel,
      staleAvailabilityDays: updated.staleAvailabilityDays,
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (err) {
    return handleApiError("PATCH /api/admin/settings", err);
  }
}
