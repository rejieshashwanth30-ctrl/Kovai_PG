import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { eventSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";

// Short-term per-IP+property view deduplication so rapid refreshes don't inflate analytics
const recentViews = new Map<string, number>();
const VIEW_DEDUPE_MS = 10 * 60_000;

function shouldCountView(request: Request, propertyId: string): boolean {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  const key = `${ip}:${propertyId}`;
  const now = Date.now();
  if (recentViews.size > 5000) {
    for (const [k, exp] of recentViews.entries()) {
      if (exp <= now) recentViews.delete(k);
    }
  }
  const expiresAt = recentViews.get(key);
  if (expiresAt && expiresAt > now) return false;
  recentViews.set(key, now + VIEW_DEDUPE_MS);
  return true;
}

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
    if (type === "PROPERTY_VIEW" && !shouldCountView(request, propertyId)) {
      return NextResponse.json({ ok: true, deduped: true });
    }

    const prisma = await getDb();
    const exists = await prisma.property.findUnique({
      where: { id: propertyId },
      select: { id: true, listingStatus: true, verificationStatus: true },
    });
    if (
      !exists ||
      exists.verificationStatus !== "verified" ||
      (exists.listingStatus !== "active" && exists.listingStatus !== "full")
    ) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    await prisma.propertyAnalyticsEvent.create({ data: { propertyId, type } });

    const inc: Record<string, { increment: number }> = {};
    if (type === "PROPERTY_VIEW") inc.viewsCount = { increment: 1 };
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
    console.error("POST /api/events failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
