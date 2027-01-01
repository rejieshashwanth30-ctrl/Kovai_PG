import { getDb } from "@/lib/db";
import { requireActiveAccount } from "@/lib/auth-server";
import { getFirstValidationMessage, isOwnedPropertyImageUrl, propertyCreateSchema } from "@/lib/validation";
import { mapPropertyFromDb, toDbAccommodationType, toDbGender } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson, safeId } from "@/lib/api-error";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "properties:create", 10, 60_000);
  if (limited) return limited;

  const auth = await requireActiveAccount(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = propertyCreateSchema.safeParse(raw);
    if (!parsed.success) {
      console.warn("POST /api/properties validation failed", {
        ownerId: auth.ctx.user.id,
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          code: i.code,
          message: i.message,
        })),
      });
      return privateJson(
        {
          error: getFirstValidationMessage(parsed.error, "Invalid property data."),
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const prisma = await getDb();

    // NEVER trust client-supplied ownerId — derive strictly from verified server session
    const ownerId = auth.ctx.user.id;
    const ownerRecord = await prisma.owner.findUnique({
      where: { id: ownerId },
      select: { id: true, status: true },
    });
    if (!ownerRecord) {
      return privateJson(
        { error: "Your Owner account is not fully provisioned. Please contact Kovai PG administration." },
        { status: 403 }
      );
    }
    if (ownerRecord.status === "suspended") {
      return privateJson(
        { error: "This owner account is currently suspended." },
        { status: 403 }
      );
    }

    // Prevent cross-owner image hijacking: non-admin owners can only attach images inside their own folder
    if (auth.ctx.role !== "admin") {
      const invalidImage = body.images.find((img) => !isOwnedPropertyImageUrl(img.url, ownerId));
      if (invalidImage) {
        return privateJson(
          { error: "Images must be uploaded under your own owner account." },
          { status: 403 }
        );
      }
    }

    // Validate nearbyColleges IDs exist so invalid IDs return 400 rather than P2003 -> 500
    const requestedColleges = body.nearbyColleges ?? [];
    if (requestedColleges.length > 0) {
      const uniqueIds = Array.from(new Set(requestedColleges.map((nc) => nc.collegeId)));
      const foundColleges = await prisma.college.findMany({
        where: { id: { in: uniqueIds } },
        select: { id: true },
      });
      if (foundColleges.length !== uniqueIds.length) {
        return privateJson(
          { error: "One or more selected colleges are invalid." },
          { status: 400 }
        );
      }
    }

    const loc = await prisma.location.findFirst({
      where: { name: { equals: body.location.area, mode: "insensitive" }, active: true },
    });

    const totalBeds = body.rooms.reduce((sum, r) => sum + r.totalBeds, 0);
    const availableBeds = body.rooms.reduce((sum, r) => sum + r.availableBeds, 0);
    const availabilityStatus =
      availableBeds === 0 ? "full" : availableBeds <= 2 ? "limited" : "available";

    const propId = safeId("prop");
    const slugBase = body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "property";
    const slug = `${slugBase}-${propId.slice(-8)}`;

    const created = await prisma.$transaction(async (tx) => {
      const prop = await tx.property.create({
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
          languagesSpoken: body.languagesSpoken,
          foodAvailable: body.foodAvailable ?? null,
          foodTypes: body.foodAvailable === false ? [] : (body.foodTypes ?? []),
          dietaryOptions: body.foodAvailable === false ? [] : (body.dietaryOptions ?? []),
          selfCookingAllowed: body.selfCookingAllowed ?? null,
          kitchenAvailable: body.kitchenAvailable ?? null,
          curfewTime: body.curfewTime ?? null,
          visitorPolicy: body.visitorPolicy ?? null,
          visitorTime: body.visitorPolicy === "ALLOWED_UNTIL" ? (body.visitorTime ?? null) : null,
          laundryOptions: body.laundryOptions ?? [],
          powerBackup: body.powerBackup ?? null,
          nearestMainRoad: body.nearestMainRoad?.trim() || null,
          nearestBusStop: body.nearestBusStop?.trim() || null,
          approxWalkTime: body.approxWalkTime ?? null,
          twoWheelerParking: body.twoWheelerParking ?? null,
          shortStayAvailable: Boolean(body.shortStayAvailable),
          shortStayDailyAvailable: body.shortStayAvailable ? Boolean(body.shortStayDailyAvailable) : false,
          shortStayWeeklyAvailable: body.shortStayAvailable ? Boolean(body.shortStayWeeklyAvailable) : false,
          shortStayDailyPrice:
            body.shortStayAvailable && body.shortStayDailyAvailable
              ? (body.shortStayDailyPrice ?? null)
              : null,
          shortStayWeeklyPrice:
            body.shortStayAvailable && body.shortStayWeeklyAvailable
              ? (body.shortStayWeeklyPrice ?? null)
              : null,
          shortStayMinimumNights: body.shortStayAvailable
            ? (body.shortStayMinimumNights ?? null)
            : null,
          shortStayNotes: body.shortStayAvailable ? (body.shortStayNotes?.trim() || null) : null,
          entranceCctv: body.entranceCctv ?? "NOT_PROVIDED",
          securityGuard: body.securityGuard ?? "NOT_PROVIDED",
          streetLighting: body.streetLighting ?? "NOT_PROVIDED",
          secureEntrance: body.secureEntrance ?? "NOT_PROVIDED",
          drinkingWaterSource: body.drinkingWaterSource ?? "NOT_PROVIDED",
          waterloggingStatus: body.waterloggingStatus ?? "NOT_PROVIDED",
          waterloggingNotes: body.waterloggingNotes?.trim() || null,
          foodCharge: body.foodAvailable === false ? null : (body.foodCharge ?? null),
          foodIncluded: body.foodAvailable === false ? false : Boolean(body.foodIncluded),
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
            create: requestedColleges.map((nc) => ({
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

      await tx.notification.create({
        data: {
          id: safeId("notif-admin-prop"),
          role: "admin",
          kind: "verification",
          title: "New property submitted for verification",
          description: `${prop.name} in ${prop.area} is awaiting review.`,
          href: "/admin/verification",
          read: false,
        },
      });

      return prop;
    });

    return privateJson(mapPropertyFromDb(created), { status: 201 });
  } catch (err) {
    return handleApiError("POST /api/properties", err, "Could not create property. Please try again.");
  }
}
