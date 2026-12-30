import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import {
  mapEnquiryFromDb,
  mapLocationFromDb,
  mapOwnerFromDb,
  mapPropertyFromDb,
  mapReportFromDb,
  mapStudentFromDb,
} from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson } from "@/lib/api-error";

const OVERVIEW_LIMIT = 200;

export async function GET(request: Request) {
  const limited = checkRateLimit(request, "admin:overview", 60, 60_000);
  if (limited) return limited;

  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const [
      properties,
      owners,
      students,
      locations,
      enquiries,
      reports,
      totalProperties,
      totalOwners,
      totalStudents,
      totalEnquiries,
      totalReports,
      pendingVerifications,
      openReports,
      contactMessagesNew,
    ] = await Promise.all([
      prisma.property.findMany({
        include: {
          rooms: true,
          images: true,
          nearbyColleges: { include: { college: true } },
          reviews: true,
        },
        orderBy: { createdAt: "desc" },
        take: OVERVIEW_LIMIT,
      }),
      prisma.owner.findMany({
        include: { _count: { select: { properties: true } } },
        orderBy: { memberSince: "desc" },
        take: OVERVIEW_LIMIT,
      }),
      prisma.student.findMany({ orderBy: { joinedAt: "desc" }, take: OVERVIEW_LIMIT }),
      prisma.location.findMany({ orderBy: { name: "asc" }, take: 200 }),
      prisma.enquiry.findMany({
        include: { timeline: true },
        orderBy: { createdAt: "desc" },
        take: OVERVIEW_LIMIT,
      }),
      prisma.listingReport.findMany({ orderBy: { createdAt: "desc" }, take: OVERVIEW_LIMIT }),
      prisma.property.count(),
      prisma.owner.count(),
      prisma.student.count(),
      prisma.enquiry.count(),
      prisma.listingReport.count(),
      prisma.property.count({ where: { verificationStatus: { in: ["pending", "changes_requested"] } } }),
      prisma.listingReport.count({ where: { status: { in: ["open", "investigating"] } } }),
      prisma.contactMessage.count({ where: { status: "new" } }),
    ]);

    return privateJson({
      counts: {
        properties: totalProperties,
        owners: totalOwners,
        students: totalStudents,
        enquiries: totalEnquiries,
        reports: totalReports,
        pendingVerifications,
        openReports,
        contactMessagesNew,
      },
      properties: properties.map(mapPropertyFromDb),
      owners: owners.map(mapOwnerFromDb),
      students: students.map(mapStudentFromDb),
      locations: locations.map(mapLocationFromDb),
      enquiries: enquiries.map(mapEnquiryFromDb),
      reports: reports.map(mapReportFromDb),
    });
  } catch (err) {
    return handleApiError("GET /api/admin/overview", err);
  }
}
