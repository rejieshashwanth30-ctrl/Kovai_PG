import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson } from "@/lib/api-error";

/**
 * Marks all unread notifications belonging strictly to the authenticated user as read.
 */
export async function POST(request: Request) {
  const limited = checkRateLimit(request, "notifications:read-all", 15, 60_000);
  if (limited) return limited;

  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const userId = auth.ctx.user.id;
    const role = auth.ctx.role;

    const scopeWhere =
      role === "admin"
        ? { role: "admin" as const, read: false }
        : { recipientId: userId, read: false };

    const result = await prisma.notification.updateMany({
      where: scopeWhere,
      data: { read: true },
    });

    return privateJson({
      ok: true,
      markedCount: result.count,
      unreadCount: 0,
      unreadEnquiryCount: 0,
    });
  } catch (err) {
    return handleApiError("POST /api/notifications/mark-all-read", err, "Could not mark notifications as read.");
  }
}
