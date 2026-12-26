import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { mapNotificationFromDb } from "@/lib/prisma-mappers";
import { handleApiError, privateJson } from "@/lib/api-error";

/**
 * Lists the authenticated user's own notifications plus authoritative unread counts.
 * Non-admin users are scoped by recipientId so dual-role OLX Owners also receive
 * replies to enquiries they sent as shoppers — without ever exposing other users' records.
 */
export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const userId = auth.ctx.user.id;
    const role = auth.ctx.role;

    const scopeWhere =
      role === "admin"
        ? { role: "admin" as const }
        : { recipientId: userId };

    const [rows, unreadCount, unreadEnquiryCount] = await Promise.all([
      prisma.notification.findMany({
        where: scopeWhere,
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.notification.count({ where: { ...scopeWhere, read: false } }),
      prisma.notification.count({ where: { ...scopeWhere, kind: "enquiry", read: false } }),
    ]);

    return privateJson({
      notifications: rows.map(mapNotificationFromDb),
      unreadCount,
      unreadEnquiryCount,
    });
  } catch (err) {
    return handleApiError("GET /api/notifications", err, "Could not load notifications.");
  }
}
