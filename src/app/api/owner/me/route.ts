import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import {
  mapEnquiryFromDb,
  mapNotificationFromDb,
  mapOwnerFromDb,
  mapPropertyFromDb,
} from "@/lib/prisma-mappers";

export async function GET() {
  const auth = await requireRole(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const isAdmin = auth.ctx.role === "admin";
    const ownerFilter = isAdmin ? {} : { ownerId: auth.ctx.user.id };
    const notifFilter = isAdmin
      ? { role: "owner" as const }
      : { role: "owner" as const, recipientId: auth.ctx.user.id };

    const [owner, properties, enquiries, notifications] = await Promise.all([
      prisma.owner.findUnique({
        where: { id: auth.ctx.user.id },
        include: { _count: { select: { properties: true } } },
      }),
      prisma.property.findMany({
        where: ownerFilter,
        include: {
          rooms: true,
          images: true,
          nearbyColleges: { include: { college: true } },
          reviews: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.enquiry.findMany({
        where: ownerFilter,
        include: { timeline: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.notification.findMany({
        where: notifFilter,
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

    return NextResponse.json(
      {
        owner: owner ? mapOwnerFromDb(owner) : null,
        properties: properties.map(mapPropertyFromDb),
        enquiries: enquiries.map(mapEnquiryFromDb),
        notifications: notifications.map(mapNotificationFromDb),
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("GET /api/owner/me failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
