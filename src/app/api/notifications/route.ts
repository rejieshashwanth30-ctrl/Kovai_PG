import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { mapNotificationFromDb } from "@/lib/prisma-mappers";

/**
 * Lists the authenticated user's own notifications plus authoritative unread counts.
 * Strictly private: Students can never read Owner notifications, and Owners can never
 * read Student or another Owner's notifications.
 */
export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const userId = auth.ctx.user.id;
    const role = auth.ctx.role;

    const ownerScope =
      role === "admin"
        ? { role: "admin" as const }
        : { role, recipientId: userId };

    const [rows, unreadCount, unreadEnquiryCount] = await Promise.all([
      prisma.notification.findMany({
        where: ownerScope,
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.notification.count({ where: { ...ownerScope, read: false } }),
      prisma.notification.count({ where: { ...ownerScope, kind: "enquiry", read: false } }),
    ]);

    return NextResponse.json(
      {
        notifications: rows.map(mapNotificationFromDb),
        unreadCount,
        unreadEnquiryCount,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("GET /api/notifications failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Could not load notifications." }, { status: 500 });
  }
}
