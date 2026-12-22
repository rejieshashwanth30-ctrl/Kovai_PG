import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";

/**
 * Lightweight unread count endpoint for Notification Bell & nav badges.
 * Uses COUNT(*) strictly scoped to the authenticated user's own role and recipientId.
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
        : { role, recipientId: userId, read: false };

    const [unreadCount, unreadEnquiryCount] = await Promise.all([
      prisma.notification.count({ where: whereBase }),
      prisma.notification.count({ where: { ...whereBase, kind: "enquiry" } }),
    ]);

    return NextResponse.json(
      { unreadCount, unreadEnquiryCount },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("GET /api/notifications/summary failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Could not load notification counts." }, { status: 500 });
  }
}
