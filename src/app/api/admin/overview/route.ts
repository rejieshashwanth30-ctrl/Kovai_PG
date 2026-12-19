import { NextResponse } from "next/server";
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

export async function GET() {
  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const [properties, owners, students, locations, enquiries, reports] = await Promise.all([
      prisma.property.findMany({
        include: {
          rooms: true,
          images: true,
          nearbyColleges: { include: { college: true } },
          reviews: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.owner.findMany({
        include: { _count: { select: { properties: true } } },
        orderBy: { memberSince: "asc" },
      }),
      prisma.student.findMany({ orderBy: { joinedAt: "asc" } }),
      prisma.location.findMany({ orderBy: { name: "asc" } }),
      prisma.enquiry.findMany({ include: { timeline: true }, orderBy: { createdAt: "desc" } }),
      prisma.listingReport.findMany({ orderBy: { createdAt: "desc" } }),
    ]);

    return NextResponse.json({
      properties: properties.map(mapPropertyFromDb),
      owners: owners.map(mapOwnerFromDb),
      students: students.map(mapStudentFromDb),
      locations: locations.map(mapLocationFromDb),
      enquiries: enquiries.map(mapEnquiryFromDb),
      reports: reports.map(mapReportFromDb),
    });
  } catch (err) {
    console.error("GET /api/admin/overview failed:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
