import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { handleApiError, privateJson } from "@/lib/api-error";

export async function GET() {
  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const messages = await prisma.contactMessage.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return privateJson({
      messages: messages.map((m) => ({
        id: m.id,
        name: m.name,
        email: m.email,
        topic: m.topic,
        message: m.message,
        status: m.status,
        createdAt: m.createdAt.toISOString(),
        updatedAt: m.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleApiError("GET /api/admin/contact", err);
  }
}
