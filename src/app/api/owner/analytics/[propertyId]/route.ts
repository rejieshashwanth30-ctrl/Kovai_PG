import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { bucketAnalyticsEvents, getRangeStart, type AnalyticsRange } from "@/lib/analytics-buckets";
import { handleApiError, privateJson } from "@/lib/api-error";

type Params = Promise<{ propertyId: string }>;

export async function GET(request: Request, { params }: { params: Params }) {
  const auth = await requireRole(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { propertyId } = await params;
    const { searchParams } = new URL(request.url);
    const rangeParam = searchParams.get("range") ?? "30d";
    const range: AnalyticsRange =
      rangeParam === "7d" || rangeParam === "30d" || rangeParam === "90d" || rangeParam === "all"
        ? rangeParam
        : "30d";
    const since = getRangeStart(range);

    const prisma = await getDb();
    const property = await prisma.property.findUnique({
      where: { id: propertyId },
      select: {
        id: true,
        name: true,
        area: true,
        ownerId: true,
        viewsCount: true,
        savesCount: true,
        enquiriesCount: true,
        contactClicksCount: true,
        whatsappClicksCount: true,
        phoneClicksCount: true,
        directionsClicksCount: true,
      },
    });
    if (!property) {
      return privateJson({ error: "Property not found." }, { status: 404 });
    }

    // Strict IDOR protection: Owner A can never view Owner B's analytics
    if (auth.ctx.role !== "admin" && property.ownerId !== auth.ctx.user.id) {
      return privateJson({ error: "Forbidden." }, { status: 403 });
    }

    const eventWhere = {
      propertyId: property.id,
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

    return privateJson({
      range,
      property: {
        id: property.id,
        name: property.name,
        area: property.area,
      },
      totals: {
        views: property.viewsCount,
        saves: property.savesCount,
        enquiries: property.enquiriesCount,
        contactClicks: property.contactClicksCount,
        whatsappClicks: property.whatsappClicksCount,
        phoneClicks: property.phoneClicksCount,
        directionsClicks: property.directionsClicksCount,
      },
      rangeEvents: {
        views: countByType.get("PROPERTY_VIEW") ?? 0,
        saves: countByType.get("PROPERTY_SAVE") ?? 0,
        unsaves: countByType.get("PROPERTY_UNSAVE") ?? 0,
        enquiries: countByType.get("ENQUIRY_SENT") ?? 0,
        whatsappClicks: countByType.get("WHATSAPP_CLICK") ?? 0,
        phoneClicks: countByType.get("PHONE_CLICK") ?? 0,
        directionsClicks: countByType.get("DIRECTIONS_CLICK") ?? 0,
        mapViews: countByType.get("MAP_VIEW") ?? 0,
        shortStayViews: countByType.get("SHORT_STAY_VIEW") ?? 0,
        safetyViews: countByType.get("SAFETY_SECTION_VIEW") ?? 0,
        qrScans: countByType.get("QR_SCAN") ?? 0,
        qrPreviews: countByType.get("QR_PREVIEW") ?? 0,
        qrDownloads: countByType.get("QR_DOWNLOAD") ?? 0,
      },
      series,
    });
  } catch (err) {
    return handleApiError("GET /api/owner/analytics/[propertyId]", err);
  }
}
