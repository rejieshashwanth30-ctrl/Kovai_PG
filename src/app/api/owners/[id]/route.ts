import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { mapPropertyFromDb } from "@/lib/prisma-mappers";

type Params = Promise<{ id: string }>;

/**
 * PUBLIC Owner Profile endpoint.
 * Strictly returns ONLY public marketplace fields — NEVER exposes:
 * - email
 * - private phone / whatsappRef / maskedPhone
 * - private analytics (views/saves/enquiries/click counts)
 * - private enquiries or moderation notes
 * - draft / suspended / paused listings
 */
export async function GET(_request: Request, { params }: { params: Params }) {
  try {
    const { id } = await params;
    if (!id || id.length > 100) {
      return NextResponse.json({ error: "Invalid owner ID." }, { status: 400 });
    }

    const prisma = await getDb();
    const owner = await prisma.owner.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        bio: true,
        area: true,
        verified: true,
        memberSince: true,
        responseTimeLabel: true,
        responseRatePercent: true,
        status: true,
        properties: {
          where: {
            listingStatus: { in: ["active", "full"] },
            verificationStatus: "verified",
          },
          include: {
            rooms: true,
            images: true,
            nearbyColleges: { include: { college: true } },
            reviews: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!owner || owner.status !== "active") {
      return NextResponse.json({ error: "Owner not found." }, { status: 404 });
    }

    const publicProperties = owner.properties.map((p) => {
      const mapped = mapPropertyFromDb(p);
      // Strip private analytics & internal moderation notes from public owner profile payload
      return {
        ...mapped,
        verificationNote: undefined,
        viewsCount: 0,
        savesCount: 0,
        enquiriesCount: 0,
        contactClicksCount: 0,
        whatsappClicksCount: 0,
        phoneClicksCount: 0,
        directionsClicksCount: 0,
      };
    });

    const derivedArea = owner.area?.trim() || publicProperties[0]?.location.area || null;

    return NextResponse.json(
      {
        id: owner.id,
        name: owner.name,
        bio: owner.bio ?? null,
        area: derivedArea,
        memberSince: owner.memberSince.toISOString().slice(0, 10),
        verified: owner.verified,
        responseTimeLabel: owner.responseTimeLabel,
        responseRatePercent: owner.responseRatePercent,
        listingCount: publicProperties.length,
        properties: publicProperties,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/owners/[id] failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json(
      { error: "Owner profile temporarily unavailable." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
