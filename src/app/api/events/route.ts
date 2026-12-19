import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { eventSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "events:create", 60, 60_000);
  if (limited) return limited;

  try {
    const raw = await request.json();
    const parsed = eventSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid event payload." }, { status: 400 });
    }

    const { propertyId, type } = parsed.data;
    const prisma = await getDb();
    const exists = await prisma.property.findUnique({ where: { id: propertyId }, select: { id: true } });
    if (!exists) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    await prisma.propertyAnalyticsEvent.create({ data: { propertyId, type } });

    const inc: Record<string, { increment: number }> = {};
    if (type === "PROPERTY_VIEW") inc.viewsCount = { increment: 1 };
    if (type === "PROPERTY_SAVE") inc.savesCount = { increment: 1 };
    if (type === "WHATSAPP_CLICK") {
      inc.whatsappClicksCount = { increment: 1 };
      inc.contactClicksCount = { increment: 1 };
    }
    if (type === "PHONE_CLICK") {
      inc.phoneClicksCount = { increment: 1 };
      inc.contactClicksCount = { increment: 1 };
    }
    if (type === "DIRECTIONS_CLICK") inc.directionsClicksCount = { increment: 1 };

    if (Object.keys(inc).length > 0) {
      await prisma.property.update({ where: { id: propertyId }, data: inc });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/events failed:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
