import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { reportCreateSchema } from "@/lib/validation";
import { mapReportFromDb } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "reports:create", 5, 60_000);
  if (limited) return limited;

  // Normal reporting requires an authenticated user; reporter identity is strictly derived from session
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = reportCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid report details.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const prisma = await getDb();
    const prop = await prisma.property.findUnique({ where: { id: parsed.data.propertyId } });
    if (!prop) return NextResponse.json({ error: "Property not found." }, { status: 404 });

    const reporterId = auth.ctx.user.id;
    const recentDup = await prisma.listingReport.findFirst({
      where: {
        reporterId,
        propertyId: prop.id,
        createdAt: { gte: new Date(Date.now() - 60 * 60_000) },
      },
    });
    if (recentDup) {
      return NextResponse.json(
        { error: "You already submitted a report for this listing recently." },
        { status: 409 }
      );
    }

    const reportedBy = auth.ctx.user.email ? `User (${auth.ctx.role})` : `Account ${reporterId.slice(0, 8)}`;

    const created = await prisma.listingReport.create({
      data: {
        id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        propertyId: prop.id,
        propertyName: prop.name,
        area: prop.area,
        reporterId,
        reportedBy,
        reason: parsed.data.reason,
        details: parsed.data.details.trim() || "Flagged via property details page.",
        status: "open",
      },
    });

    await prisma.notification.create({
      data: {
        id: `notif-rep-${Date.now()}`,
        role: "admin",
        kind: "system",
        title: "New listing report received",
        description: `${prop.name}: ${parsed.data.reason}`,
        href: "/admin/reports",
        read: false,
      },
    });

    return NextResponse.json(mapReportFromDb(created), { status: 201 });
  } catch (err) {
    console.error("POST /api/reports failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
