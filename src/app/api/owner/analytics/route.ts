import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";

function getRangeStart(range: string): Date | null {
  const now = Date.now();
  if (range === "7d") return new Date(now - 7 * 24 * 60 * 60 * 1000);
  if (range === "30d") return new Date(now - 30 * 24 * 60 * 60 * 1000);
  if (range === "90d") return new Date(now - 90 * 24 * 60 * 60 * 1000);
  return null;
}

export async function GET(request: Request) {
  const auth = await requireRole(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const rangeParam = searchParams.get("range") ?? "30d";
    const range = ["7d", "30d", "90d", "all"].includes(rangeParam) ? rangeParam : "30d";
    const since = getRangeStart(range);

    const prisma = await getDb();
    const isAdmin = auth.ctx.role === "admin";
    const ownerWhere = isAdmin ? {} : { ownerId: auth.ctx.user.id };

    const properties = await prisma.property.findMany({
      where: ownerWhere,
      select: {
        id: true,
        name: true,
        area: true,
        gender: true,
        type: true,
        viewsCount: true,
        savesCount: true,
        enquiriesCount: true,
        contactClicksCount: true,
        whatsappClicksCount: true,
        phoneClicksCount: true,
        directionsClicksCount: true,
        availabilityUpdatedAt: true,
        listingStatus: true,
        verificationStatus: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const propertyIds = properties.map((p) => p.id);
    if (propertyIds.length === 0) {
      return NextResponse.json(
        {
          range,
          totals: { listings: 0, views: 0, saves: 0, enquiries: 0, contactClicks: 0 },
          rangeEvents: { views: 0, saves: 0, enquiries: 0, contactClicks: 0, mapViews: 0 },
          series: [],
          properties: [],
        },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const eventWhere = {
      propertyId: { in: propertyIds },
      ...(since ? { createdAt: { gte: since } } : {}),
    };

    const [grouped, recentEvents] = await Promise.all([
      prisma.propertyAnalyticsEvent.groupBy({
        by: ["type"],
        where: eventWhere,
        _count: { _all: true },
      }),
      prisma.propertyAnalyticsEvent.findMany({
        where: {
          ...eventWhere,
          type: { in: ["PROPERTY_VIEW", "ENQUIRY_SENT"] },
        },
        select: { type: true, createdAt: true },
        orderBy: { createdAt: "asc" },
        take: 10000,
      }),
    ]);

    const countByType = new Map<string, number>();
    for (const row of grouped) countByType.set(row.type, row._count._all);

    const bucketMap = new Map<string, { label: string; views: number; enquiries: number }>();
    for (const ev of recentEvents) {
      const key = ev.createdAt.toISOString().slice(0, 10);
      const existing = bucketMap.get(key) ?? {
        label: ev.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        views: 0,
        enquiries: 0,
      };
      if (ev.type === "PROPERTY_VIEW") existing.views += 1;
      if (ev.type === "ENQUIRY_SENT") existing.enquiries += 1;
      bucketMap.set(key, existing);
    }

    const totals = properties.reduce(
      (acc, p) => ({
        listings: acc.listings + 1,
        views: acc.views + p.viewsCount,
        saves: acc.saves + p.savesCount,
        enquiries: acc.enquiries + p.enquiriesCount,
        contactClicks: acc.contactClicks + p.contactClicksCount,
      }),
      { listings: 0, views: 0, saves: 0, enquiries: 0, contactClicks: 0 }
    );

    return NextResponse.json(
      {
        range,
        totals,
        rangeEvents: {
          views: countByType.get("PROPERTY_VIEW") ?? 0,
          saves: countByType.get("PROPERTY_SAVE") ?? 0,
          unsaves: countByType.get("PROPERTY_UNSAVE") ?? 0,
          enquiries: countByType.get("ENQUIRY_SENT") ?? 0,
          contactClicks:
            (countByType.get("WHATSAPP_CLICK") ?? 0) + (countByType.get("PHONE_CLICK") ?? 0),
          mapViews: countByType.get("MAP_VIEW") ?? 0,
        },
        series: Array.from(bucketMap.values()).slice(-14),
        properties,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("GET /api/owner/analytics failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
