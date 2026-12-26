import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { handleApiError, privateJson } from "@/lib/api-error";

/**
 * Lightweight unread count endpoint for Notification Bell & nav badges.
 * Uses recipientId for non-admin users so dual-role Owners also see shopper replies.
 */
export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const userId = auth.ctx.user.id;
    const role = auth.ctx.role;

    const whereBase =
      role === "admin"
        ? { role: "admin" as const, read: false }
        : { recipientId: userId, read: false };

    const [unreadCount, unreadEnquiryCount] = await Promise.all([
      prisma.notification.count({ where: whereBase }),
      prisma.notification.count({ where: { ...whereBase, kind: "enquiry" } }),
    ]);

    return privateJson({ unreadCount, unreadEnquiryCount });
  } catch (err) {
    return handleApiError("GET /api/notifications/summary", err, "Could not load notification counts.");
  }
}
