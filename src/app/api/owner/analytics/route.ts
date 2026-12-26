import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { bucketAnalyticsEvents, getRangeStart, type AnalyticsRange } from "@/lib/analytics-buckets";
import { handleApiError, privateJson } from "@/lib/api-error";

export async function GET(request: Request) {
  const auth = await requireRole(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const rangeParam = searchParams.get("range") ?? "30d";
    const range: AnalyticsRange =
      rangeParam === "7d" || rangeParam === "30d" || rangeParam === "90d" || rangeParam === "all"
        ? rangeParam
        : "30d";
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
      return privateJson({
        range,
        totals: { listings: 0, views: 0, saves: 0, enquiries: 0, contactClicks: 0 },
        rangeEvents: { views: 0, saves: 0, enquiries: 0, contactClicks: 0, mapViews: 0 },
        series: [],
        properties: [],
      });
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

    const series = bucketAnalyticsEvents(recentEvents, range);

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

    return privateJson({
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
      series,
      properties,
    });
  } catch (err) {
    return handleApiError("GET /api/owner/analytics", err);
  }
}
