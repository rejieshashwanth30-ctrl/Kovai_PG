import { NextResponse } from "next/server";
import type { AccommodationType, GenderPreference } from "@prisma/client";
import { getDb } from "@/lib/db";
import { mapLocationFromDb, mapPropertyFromDb } from "@/lib/prisma-mappers";
import { SPOKEN_LANGUAGE_CODES } from "@/lib/property-features";

function parseLanguageParam(raw: string | null): string[] | "INVALID" | null {
  if (!raw || raw.trim().toUpperCase() === "ALL") return null;
  const values = raw
    .split(",")
    .map((v) => v.trim().toUpperCase())
    .filter(Boolean);
  if (values.length === 0) return null;
  const allowed = new Set<string>(SPOKEN_LANGUAGE_CODES);
  if (values.some((v) => !allowed.has(v))) return "INVALID";
  return Array.from(new Set(values));
}

function parseGenderParam(raw: string | null): GenderPreference | "INVALID" | null {
  if (!raw || raw.toUpperCase() === "ALL") return null;
  const v = raw.trim().toUpperCase();
  if (v === "BOYS") return "boys";
  if (v === "GIRLS") return "girls";
  if (v === "MIXED" || v === "UNISEX") return "unisex";
  return "INVALID";
}

function parseTypeParam(raw: string | null): AccommodationType | "INVALID" | null {
  if (!raw || raw.toUpperCase() === "ALL") return null;
  const v = raw.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (v === "PG") return "pg";
  if (v === "HOSTEL") return "hostel";
  if (v === "PRIVATE_ROOM") return "private_room";
  if (v === "SHARED_ROOM") return "shared_room";
  return "INVALID";
}

/**
 * PUBLIC marketplace catalog endpoint.
 * Strictly exposes only non-sensitive public data:
 * - Active/full public listings (supports validated ?gender=BOYS|GIRLS|MIXED and ?type=...)
 * - Public owner summary (NO owner email, NO private statuses)
 * - Active Coimbatore locations
 * Private students, enquiries, reports, saved IDs, and notifications are NEVER returned here.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const genderFilter = parseGenderParam(searchParams.get("gender"));
  if (genderFilter === "INVALID") {
    return NextResponse.json(
      { error: "Invalid gender filter. Use BOYS, GIRLS, or MIXED." },
      { status: 400 }
    );
  }
  const typeFilter = parseTypeParam(searchParams.get("type"));
  if (typeFilter === "INVALID") {
    return NextResponse.json(
      { error: "Invalid accommodation type filter." },
      { status: 400 }
    );
  }
  const languageFilter = parseLanguageParam(searchParams.get("language"));
  if (languageFilter === "INVALID") {
    return NextResponse.json(
      { error: "Invalid language filter." },
      { status: 400 }
    );
  }

  const limitRaw = Number(searchParams.get("limit") ?? "150");
  const limit = Number.isInteger(limitRaw) && limitRaw >= 1 && limitRaw <= 150 ? limitRaw : 150;
  const offsetRaw = Number(searchParams.get("offset") ?? "0");
  const offset = Number.isInteger(offsetRaw) && offsetRaw >= 0 && offsetRaw <= 10000 ? offsetRaw : 0;

  try {
    const prisma = await getDb();

    const [dbProperties, dbOwners, dbLocations] = await Promise.all([
      prisma.property.findMany({
        where: {
          listingStatus: { in: ["active", "full"] },
          verificationStatus: "verified",
          ...(genderFilter ? { gender: genderFilter } : {}),
          ...(typeFilter ? { type: typeFilter } : {}),
          ...(languageFilter ? { languagesSpoken: { hasSome: languageFilter } } : {}),
        },
        include: {
          rooms: true,
          images: true,
          nearbyColleges: { include: { college: true } },
          reviews: { orderBy: { createdAt: "desc" }, take: 20 },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset,
      }),
      prisma.owner.findMany({
        where: { status: "active" },
        select: {
          id: true,
          name: true,
          bio: true,
          area: true,
          maskedPhone: true,
          whatsappRef: true,
          verified: true,
          memberSince: true,
          responseTimeLabel: true,
          responseRatePercent: true,
          status: true,
          _count: {
            select: {
              properties: {
                where: {
                  listingStatus: { in: ["active", "full"] },
                  verificationStatus: "verified",
                },
              },
            },
          },
        },
      }),
      prisma.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    ]);

    return NextResponse.json(
      {
        source: "neon-postgresql",
        properties: dbProperties.map((p) => ({
          ...mapPropertyFromDb(p),
          // Strip internal owner analytics counters from public marketplace responses
          viewsCount: 0,
          savesCount: 0,
          enquiriesCount: 0,
          contactClicksCount: 0,
          whatsappClicksCount: 0,
          phoneClicksCount: 0,
          directionsClicksCount: 0,
        })),
        owners: dbOwners.map((o) => {
          const digits = (o.whatsappRef ?? "").replace(/\D/g, "");
          return {
            id: o.id,
            name: o.name,
            email: "", // Never expose owner email publicly
            bio: o.bio ?? undefined,
            area: o.area ?? undefined,
            maskedPhone: o.maskedPhone,
            hasWhatsapp: digits.length >= 10, // Never expose raw whatsappRef digits publicly
            verified: o.verified,
            memberSince: o.memberSince.toISOString().slice(0, 10),
            responseTimeLabel: o.responseTimeLabel,
            responseRatePercent: o.responseRatePercent,
            propertiesCount: o._count.properties,
            status: o.status,
          };
        }),
        locations: dbLocations.map(mapLocationFromDb),
      },
      {
        headers: {
          // Public catalog only — brief edge cache accelerates mobile browsing while propagating approvals quickly
          "Cache-Control": "public, s-maxage=15, stale-while-revalidate=45",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/marketplace failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json(
      { error: "Marketplace temporarily unavailable. Please try again." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
