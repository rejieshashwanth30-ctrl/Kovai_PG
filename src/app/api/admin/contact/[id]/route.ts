import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { handleApiError, privateJson } from "@/lib/api-error";
import { checkRateLimit } from "@/lib/rate-limit";

type Params = Promise<{ id: string }>;

const contactPatchSchema = z.object({
  status: z.enum(["new", "read", "resolved"]),
});

export async function PATCH(request: Request, { params }: { params: Params }) {
  const limited = checkRateLimit(request, "admin:contact:patch", 40, 60_000);
  if (limited) return limited;

  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    if (!id || id.length > 120) {
      return privateJson({ error: "Invalid message ID." }, { status: 400 });
    }
    const raw = await request.json();
    const parsed = contactPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return privateJson({ error: "Invalid status." }, { status: 400 });
    }

    const prisma = await getDb();
    const updated = await prisma.contactMessage.update({
      where: { id },
      data: { status: parsed.data.status },
    });

    return privateJson({
      message: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        topic: updated.topic,
        message: updated.message,
        status: updated.status,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    return handleApiError("PATCH /api/admin/contact/[id]", err);
  }
}
