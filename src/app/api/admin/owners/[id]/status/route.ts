import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { handleApiError, privateJson } from "@/lib/api-error";
import { createAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase-admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { mapOwnerFromDb } from "@/lib/prisma-mappers";

type Params = Promise<{ id: string }>;

const statusSchema = z.object({
  status: z.enum(["active", "suspended"]),
});

export async function PATCH(request: Request, { params }: { params: Params }) {
  const limited = checkRateLimit(request, "admin:owner:status", 30, 60_000);
  if (limited) return limited;

  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    if (!id || id.length > 120) {
      return privateJson({ error: "Invalid owner ID." }, { status: 400 });
    }
    if (id === auth.ctx.user.id) {
      return privateJson({ error: "You cannot suspend your own administrator account." }, { status: 400 });
    }

    const raw = await request.json();
    const parsed = statusSchema.safeParse(raw);
    if (!parsed.success) {
      return privateJson({ error: "Invalid status. Use 'active' or 'suspended'." }, { status: 400 });
    }

    const prisma = await getDb();
    const existing = await prisma.owner.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return privateJson({ error: "Owner not found." }, { status: 404 });
    }

    const updated = await prisma.owner.update({
      where: { id },
      data: { status: parsed.data.status },
      include: { _count: { select: { properties: true } } },
    });

    // Best-effort sync with Supabase Auth ban state (Neon status remains authoritative)
    let authSynced = false;
    if (isSupabaseAdminConfigured()) {
      try {
        const admin = createAdminClient();
        const { error } = await admin.auth.admin.updateUserById(id, {
          ban_duration: parsed.data.status === "suspended" ? "876000h" : "none",
        });
        authSynced = !error;
      } catch {
        authSynced = false;
      }
    }

    return privateJson({
      owner: mapOwnerFromDb(updated),
      authSynced,
    });
  } catch (err) {
    return handleApiError("PATCH /api/admin/owners/[id]/status", err);
  }
}
