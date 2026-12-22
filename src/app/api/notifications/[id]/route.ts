import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { checkRateLimit } from "@/lib/rate-limit";

type Params = Promise<{ id: string }>;

/**
 * Marks a single notification owned by the authenticated user as read.
 * Returns 404 if the notification doesn't exist or belongs to another user.
 */
export async function PATCH(request: Request, { params }: { params: Params }) {
  const limited = checkRateLimit(request, "notifications:read", 60, 60_000);
  if (limited) return limited;

  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    if (!id || id.length > 120) {
      return NextResponse.json({ error: "Invalid notification ID." }, { status: 400 });
    }

    const prisma = await getDb();
    const userId = auth.ctx.user.id;
    const role = auth.ctx.role;

    const scopeWhere =
      role === "admin"
        ? { id, role: "admin" as const }
        : { id, role, recipientId: userId };

    const updated = await prisma.notification.updateMany({
      where: scopeWhere,
      data: { read: true },
    });

    if (updated.count === 0) {
      return NextResponse.json({ error: "Notification not found." }, { status: 404 });
    }

    const unreadWhere =
      role === "admin"
        ? { role: "admin" as const, read: false }
        : { role, recipientId: userId, read: false };

    const [unreadCount, unreadEnquiryCount] = await Promise.all([
      prisma.notification.count({ where: unreadWhere }),
      prisma.notification.count({ where: { ...unreadWhere, kind: "enquiry" } }),
    ]);

    return NextResponse.json(
      { ok: true, id, unreadCount, unreadEnquiryCount },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("PATCH /api/notifications/[id] failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Could not update notification." }, { status: 500 });
  }
}
