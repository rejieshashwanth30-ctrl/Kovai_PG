import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { getFirstValidationMessage, propertyCreateSchema } from "@/lib/validation";
import { mapPropertyFromDb, toDbAccommodationType, toDbGender } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "properties:create", 10, 60_000);
  if (limited) return limited;

  const auth = await requireRole(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = propertyCreateSchema.safeParse(raw);
    if (!parsed.success) {
      // Safe server-side diagnostics (never logs secrets, cookies, or tokens)
      console.warn("POST /api/properties validation failed", {
        ownerId: auth.ctx.user.id,
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          code: i.code,
          message: i.message,
        })),
      });
      return NextResponse.json(
        {
          error: getFirstValidationMessage(parsed.error, "Invalid property data."),
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const prisma = await getDb();

    // NEVER trust client-supplied ownerId — derive strictly from verified server session & require provisioned Owner row
    const ownerId = auth.ctx.user.id;
    const ownerRecord = await prisma.owner.findUnique({
      where: { id: ownerId },
      select: { id: true, status: true },
    });
    if (!ownerRecord) {
      return NextResponse.json(
        { error: "Your Owner account is not fully provisioned. Please contact Kovai PG administration." },
        { status: 403 }
      );
    }
    if (ownerRecord.status === "suspended") {
      return NextResponse.json(
        { error: "This owner account is currently suspended." },
        { status: 403 }
      );
    }

    const loc = await prisma.location.findFirst({
      where: { name: { equals: body.location.area, mode: "insensitive" }, active: true },
    });

    const totalBeds = body.rooms.reduce((sum, r) => sum + r.totalBeds, 0);
    const availableBeds = body.rooms.reduce((sum, r) => sum + r.availableBeds, 0);
    const availabilityStatus =
      availableBeds === 0 ? "full" : availableBeds <= 2 ? "limited" : "available";

    const propId = `prop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const slug = `${body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${propId.slice(-5)}`;

    const created = await prisma.property.create({
      data: {
        id: propId,
        slug,
        name: body.name,
        type: toDbAccommodationType(body.type),
        gender: toDbGender(body.genderCategory ?? body.gender ?? "Boys"),
        description: body.description,
        highlights: body.highlights ?? [],
        houseRules: body.houseRules ?? [],
        noticePeriodDays: body.noticePeriodDays ?? 30,
        foodCharge: body.foodCharge ?? null,
        foodIncluded: Boolean(body.foodIncluded),
        electricityCharge: body.electricityCharge ?? null,
        electricityIncluded: Boolean(body.electricityIncluded),
        maintenanceCharge: body.maintenanceCharge ?? null,
        maintenanceIncluded: Boolean(body.maintenanceIncluded),
        otherMonthlyCharge: body.otherMonthlyCharge ?? null,
        otherChargeLabel: body.otherChargeLabel ?? null,
        address: body.location.address,
        area: body.location.area,
        city: body.location.city,
        state: body.location.state,
        pincode: body.location.pincode,
        placeId: body.location.placeId ?? null,
        lat: body.location.coordinates.lat,
        lng: body.location.coordinates.lng,
        locationId: loc?.id ?? null,
        facilities: body.facilities,
        totalBeds,
        availableBeds,
        availabilityStatus,
        availabilityUpdatedAt: new Date(),
        availabilityUpdatedBy: "owner",
        ownerId,
        verificationStatus: "pending", // Always pending until ADMIN approves
        listingStatus: availableBeds === 0 ? "full" : "active",
        isNew: true,
        rooms: {
          create: body.rooms.map((r, i) => ({
            id: `${propId}-r-${i}`,
            label: r.label,
            sharing: r.sharing,
            monthlyRent: r.monthlyRent,
            deposit: r.deposit,
            totalBeds: r.totalBeds,
            availableBeds: r.availableBeds,
            attachedBathroom: r.attachedBathroom,
            ac: r.ac,
          })),
        },
        images: {
          create: body.images.map((img, i) => ({
            id: `${propId}-img-${i}`,
            url: img.url,
            alt: img.alt,
            category: img.category,
            isPrimary: Boolean(img.isPrimary) || i === 0,
            sortOrder: i,
          })),
        },
        nearbyColleges: {
          create: (body.nearbyColleges ?? []).map((nc) => ({
            id: `${propId}__${nc.collegeId}`,
            collegeId: nc.collegeId,
            distanceKm: nc.distanceKm,
          })),
        },
      },
      include: {
        rooms: true,
        images: true,
        nearbyColleges: { include: { college: true } },
        reviews: true,
      },
    });

    await prisma.notification.create({
      data: {
        id: `notif-admin-prop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: "admin",
        kind: "verification",
        title: "New property submitted for verification",
        description: `${created.name} in ${created.area} is awaiting review.`,
        href: "/admin/verification",
        read: false,
      },
    });

    return NextResponse.json(mapPropertyFromDb(created), { status: 201 });
  } catch (err) {
    const isUniqueConflict =
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: unknown }).code === "P2002";
    if (isUniqueConflict) {
      return NextResponse.json(
        { error: "A similar property listing already exists. Please try again." },
        { status: 409 }
      );
    }
    console.error("POST /api/properties failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json(
      { error: "Could not create property. Please try again." },
      { status: 500 }
    );
  }
}
