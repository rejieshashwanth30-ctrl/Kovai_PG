import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAuthenticatedContext } from "@/lib/auth-server";
import { reportCreateSchema } from "@/lib/validation";
import { mapReportFromDb } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "reports:create", 5, 60_000);
  if (limited) return limited;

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

    const auth = await getAuthenticatedContext();
    const reportedBy = auth?.user.email ? `User (${auth.role})` : "Visitor";

    const created = await prisma.listingReport.create({
      data: {
        id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        propertyId: prop.id,
        propertyName: prop.name,
        area: prop.area,
        reportedBy,
        reason: parsed.data.reason,
        details: parsed.data.details,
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
    console.error("POST /api/reports failed:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
