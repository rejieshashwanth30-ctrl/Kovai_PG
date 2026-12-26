import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireActiveAccount } from "@/lib/auth-server";
import { handleApiError, privateJson } from "@/lib/api-error";
import { checkRateLimit } from "@/lib/rate-limit";

const ownerSettingsSchema = z.object({
  enquiryAlerts: z.boolean(),
  staleReminders: z.boolean(),
});

export async function GET() {
  const auth = await requireActiveAccount(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const owner = await prisma.owner.findUnique({
      where: { id: auth.ctx.user.id },
      select: { enquiryAlerts: true, staleReminders: true },
    });
    if (!owner) {
      return privateJson({ enquiryAlerts: true, staleReminders: true });
    }
    return privateJson(owner);
  } catch (err) {
    return handleApiError("GET /api/owner/settings", err);
  }
}

export async function PATCH(request: Request) {
  const limited = checkRateLimit(request, "owner:settings:patch", 20, 60_000);
  if (limited) return limited;

  const auth = await requireActiveAccount(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = ownerSettingsSchema.safeParse(raw);
    if (!parsed.success) {
      return privateJson({ error: "Invalid settings." }, { status: 400 });
    }

    const prisma = await getDb();
    const updated = await prisma.owner.update({
      where: { id: auth.ctx.user.id },
      data: {
        enquiryAlerts: parsed.data.enquiryAlerts,
        staleReminders: parsed.data.staleReminders,
      },
      select: { enquiryAlerts: true, staleReminders: true },
    });

    return privateJson(updated);
  } catch (err) {
    return handleApiError("PATCH /api/owner/settings", err);
  }
}
