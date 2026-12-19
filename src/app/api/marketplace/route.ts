import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { mapLocationFromDb, mapPropertyFromDb } from "@/lib/prisma-mappers";

/**
 * PUBLIC marketplace catalog endpoint.
 * Strictly exposes only non-sensitive public data:
 * - Active/full public listings (no draft, paused, or suspended)
 * - Public owner summary (NO owner email, NO private statuses)
 * - Active Coimbatore locations
 * Private students, enquiries, reports, saved IDs, and notifications are NEVER returned here.
 */
export async function GET() {
  try {
    const prisma = await getDb();

    const [dbProperties, dbOwners, dbLocations] = await Promise.all([
      prisma.property.findMany({
        where: { listingStatus: { in: ["active", "full"] } },
        include: {
          rooms: true,
          images: true,
          nearbyColleges: { include: { college: true } },
          reviews: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.owner.findMany({
        where: { status: "active" },
        select: {
          id: true,
          name: true,
          maskedPhone: true,
          whatsappRef: true,
          verified: true,
          memberSince: true,
          responseTimeLabel: true,
          responseRatePercent: true,
          status: true,
          _count: { select: { properties: true } },
        },
      }),
      prisma.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    ]);

    return NextResponse.json({
      source: "neon-postgresql",
      properties: dbProperties.map(mapPropertyFromDb),
      owners: dbOwners.map((o) => ({
        id: o.id,
        name: o.name,
        email: "", // Never expose owner email publicly
        maskedPhone: o.maskedPhone,
        whatsappRef: o.whatsappRef,
        verified: o.verified,
        memberSince: o.memberSince.toISOString().slice(0, 10),
        responseTimeLabel: o.responseTimeLabel,
        responseRatePercent: o.responseRatePercent,
        propertiesCount: o._count.properties,
        status: o.status,
      })),
      locations: dbLocations.map(mapLocationFromDb),
    });
  } catch (err) {
    console.error("GET /api/marketplace failed:", err);
    return NextResponse.json(
      { error: "Unable to load listings right now. Please try again." },
      { status: 503 }
    );
  }
}
