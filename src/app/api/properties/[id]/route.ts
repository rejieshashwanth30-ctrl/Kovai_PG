import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAuthenticatedContext, requireActiveAccount } from "@/lib/auth-server";
import { getFirstValidationMessage, propertyPatchSchema } from "@/lib/validation";
import { mapPropertyFromDb, toDbAccommodationType, toDbGender, toPublicProperty } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson, safeId } from "@/lib/api-error";
import { createAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase-admin";
import { createClient as createSupabaseServerClient } from "@/utils/supabase/server";

type Params = Promise<{ id: string }>;

const STORAGE_PUBLIC_MARKER = "/storage/v1/object/public/property-images/";

function extractOwnedStoragePath(url: string, ownerId: string): string | null {
  try {
    const parsed = new URL(url);
    const idx = parsed.pathname.indexOf(STORAGE_PUBLIC_MARKER);
    if (idx === -1) return null;
    const rawPath = decodeURIComponent(parsed.pathname.slice(idx + STORAGE_PUBLIC_MARKER.length));
    // Strictly confine deletion to the owning owner's folder to prevent cross-owner deletion
    if (
      !rawPath.startsWith(`${ownerId}/`) ||
      rawPath.includes("..") ||
      rawPath.includes("\\") ||
      rawPath.includes("\0")
    ) {
      return null;
    }
    return rawPath;
  } catch {
    return null;
  }
}

export async function GET(_request: Request, { params }: { params: Params }) {
  try {
    const { id } = await params;
    if (!id || id.length > 100) {
      return NextResponse.json({ error: "Invalid property ID." }, { status: 400 });
    }
    const prisma = await getDb();
    const property = await prisma.property.findUnique({
      where: { id },
      include: {
        rooms: true,
        images: true,
        nearbyColleges: { include: { college: true } },
        reviews: true,
      },
    });
    if (!property) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    const isPubliclyVisible =
      (property.listingStatus === "active" || property.listingStatus === "full") &&
      property.verificationStatus === "verified";

    const ctx = await getAuthenticatedContext();
    const isOwnerOrAdmin =
      Boolean(ctx) && (ctx!.role === "admin" || ctx!.user.id === property.ownerId);

    if (!isPubliclyVisible && !isOwnerOrAdmin) {
      return privateJson({ error: "Property not found." }, { status: 404 });
    }

    const mapped = mapPropertyFromDb(property);
    return NextResponse.json(isOwnerOrAdmin ? mapped : toPublicProperty(mapped), {
      headers: { "Cache-Control": isOwnerOrAdmin ? "private, no-store" : "no-store" },
    });
  } catch (err) {
    return handleApiError("GET /api/properties/[id]", err);
  }
}

export async function PATCH(request: Request, { params }: { params: Params }) {
  const limited = checkRateLimit(request, "properties:update", 30, 60_000);
  if (limited) return limited;

  const auth = await requireActiveAccount(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    if (!id || id.length > 100) {
      return privateJson({ error: "Invalid property ID." }, { status: 400 });
    }
    const raw = await request.json();
    const parsed = propertyPatchSchema.safeParse(raw);
    if (!parsed.success) {
      console.warn("PATCH /api/properties/[id] validation failed", {
        userId: auth.ctx.user.id,
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          code: i.code,
          message: i.message,
        })),
      });
      return privateJson(
        {
          error: getFirstValidationMessage(parsed.error, "Invalid update payload."),
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const prisma = await getDb();
    const existing = await prisma.property.findUnique({
      where: { id },
      include: { rooms: { orderBy: { id: "asc" } } },
    });
    if (!existing) {
      return privateJson({ error: "Property not found." }, { status: 404 });
    }

    // Strict IDOR protection: Owner can only modify their OWN property
    const isAdmin = auth.ctx.role === "admin";
    if (!isAdmin && existing.ownerId !== auth.ctx.user.id) {
      return privateJson({ error: "Forbidden." }, { status: 403 });
    }

    // Only Admin can verify, reject, request changes, or suspend a listing
    if ((body.verificationStatus !== undefined || body.verificationNote !== undefined) && !isAdmin) {
      return privateJson({ error: "Only administrators can modify verification status." }, { status: 403 });
    }
    if (body.listingStatus === "suspended" && !isAdmin) {
      return privateJson({ error: "Only administrators can suspend listings." }, { status: 403 });
    }

    // Validate nearbyColleges IDs exist when updating location
    if (body.nearbyColleges && body.nearbyColleges.length > 0) {
      const uniqueIds = Array.from(new Set(body.nearbyColleges.map((nc) => nc.collegeId)));
      const foundColleges = await prisma.college.findMany({
        where: { id: { in: uniqueIds } },
        select: { id: true },
      });
      if (foundColleges.length !== uniqueIds.length) {
        return privateJson({ error: "One or more selected colleges are invalid." }, { status: 400 });
      }
    }

    const matchedLocation = body.location
      ? await prisma.location.findFirst({
          where: { name: { equals: body.location.area, mode: "insensitive" }, active: true },
          select: { id: true },
        })
      : null;

    // Validate room-level updates before opening transaction
    if (body.roomUpdates && body.roomUpdates.length > 0) {
      const roomMap = new Map(existing.rooms.map((r) => [r.id, r]));
      for (const upd of body.roomUpdates) {
        const room = roomMap.get(upd.roomId);
        if (!room) {
          return privateJson({ error: "Invalid room specified for this property." }, { status: 400 });
        }
        if (upd.availableBeds > room.totalBeds) {
          return privateJson(
            { error: `Available beds for ${room.label} cannot exceed total beds (${room.totalBeds}).` },
            { status: 400 }
          );
        }
      }
    }

    // Validate cross-field rules against merged existing state so partial PATCHes cannot create contradictions
    const effectiveFoodAvailable =
      body.foodAvailable !== undefined ? body.foodAvailable : existing.foodAvailable;
    if (
      (body.foodAvailable === false ||
        (body.foodAvailable === undefined && effectiveFoodAvailable === false)) &&
      ((body.foodTypes && body.foodTypes.length > 0) ||
        (body.dietaryOptions && body.dietaryOptions.length > 0) ||
        body.foodIncluded === true ||
        (typeof body.foodCharge === "number" && body.foodCharge > 0))
    ) {
      return privateJson(
        {
          error:
            body.foodAvailable === false
              ? "Food details cannot be selected when food is not provided."
              : "Enable Food Available before adding food types, dietary options, or food charges.",
        },
        { status: 400 }
      );
    }
    const effectiveVisitorPolicy =
      body.visitorPolicy !== undefined ? body.visitorPolicy : existing.visitorPolicy;
    const effectiveVisitorTime =
      body.visitorTime !== undefined ? body.visitorTime : existing.visitorTime;
    if (effectiveVisitorPolicy === "ALLOWED_UNTIL" && !effectiveVisitorTime) {
      return privateJson(
        { error: "Specify the time until visitors are allowed (e.g. 8:00 PM)." },
        { status: 400 }
      );
    }

    // Validate merged short-stay consistency on partial PATCHes
    const effectiveShortStay =
      body.shortStayAvailable !== undefined ? body.shortStayAvailable : existing.shortStayAvailable;
    const effectiveDailyAvail =
      effectiveShortStay
        ? (body.shortStayDailyAvailable !== undefined
            ? body.shortStayDailyAvailable
            : existing.shortStayDailyAvailable)
        : false;
    const effectiveWeeklyAvail =
      effectiveShortStay
        ? (body.shortStayWeeklyAvailable !== undefined
            ? body.shortStayWeeklyAvailable
            : existing.shortStayWeeklyAvailable)
        : false;
    const effectiveDailyPrice =
      body.shortStayDailyPrice !== undefined
        ? body.shortStayDailyPrice
        : existing.shortStayDailyPrice;
    const effectiveWeeklyPrice =
      body.shortStayWeeklyPrice !== undefined
        ? body.shortStayWeeklyPrice
        : existing.shortStayWeeklyPrice;

    if (effectiveShortStay) {
      if (!effectiveDailyAvail && !effectiveWeeklyAvail) {
        return privateJson(
          { error: "Select at least Daily stay or Weekly stay when short-stay is enabled." },
          { status: 400 }
        );
      }
      if (effectiveDailyAvail && (effectiveDailyPrice === null || effectiveDailyPrice === undefined)) {
        return privateJson({ error: "Enter a valid daily short-stay price." }, { status: 400 });
      }
      if (effectiveWeeklyAvail && (effectiveWeeklyPrice === null || effectiveWeeklyPrice === undefined)) {
        return privateJson({ error: "Enter a valid weekly short-stay price." }, { status: 400 });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const data: Record<string, unknown> = {};
      let availabilityChanged = false;
      let nextAvailableBeds = existing.availableBeds;
      let nextTotalBeds = existing.totalBeds;

      if (body.roomUpdates && body.roomUpdates.length > 0) {
        availabilityChanged = true;
        const roomOverrides = new Map(body.roomUpdates.map((u) => [u.roomId, u.availableBeds]));
        let totalSum = 0;
        let availSum = 0;

        for (const room of existing.rooms) {
          const newAvail = roomOverrides.has(room.id)
            ? roomOverrides.get(room.id)!
            : room.availableBeds;
          if (roomOverrides.has(room.id)) {
            await tx.room.update({
              where: { id: room.id },
              data: { availableBeds: newAvail },
            });
          }
          totalSum += room.totalBeds;
          availSum += newAvail;
        }
        nextTotalBeds = totalSum;
        nextAvailableBeds = availSum;
      } else if (typeof body.availableBeds === "number") {
        // Keep room-level availability strictly synchronized with property aggregate
        availabilityChanged = true;
        const totalFromRooms = existing.rooms.reduce((s, r) => s + r.totalBeds, 0);
        const bounded = Math.max(0, Math.min(totalFromRooms || existing.totalBeds, body.availableBeds));
        let remaining = bounded;
        for (const room of existing.rooms) {
          const assigned = bounded === 0 ? 0 : Math.min(room.totalBeds, remaining);
          remaining -= assigned;
          if (assigned !== room.availableBeds) {
            await tx.room.update({
              where: { id: room.id },
              data: { availableBeds: assigned },
            });
          }
        }
        nextTotalBeds = totalFromRooms || existing.totalBeds;
        nextAvailableBeds = existing.rooms.length > 0 ? bounded : bounded;
      }

      if (availabilityChanged) {
        const nextStatus = nextAvailableBeds === 0 ? "full" : nextAvailableBeds <= 2 ? "limited" : "available";
        data.totalBeds = nextTotalBeds;
        data.availableBeds = nextAvailableBeds;
        data.availabilityStatus = nextStatus;
        data.availabilityUpdatedAt = new Date();
        data.availabilityUpdatedBy = isAdmin ? "admin" : "owner";
        if (nextAvailableBeds === 0) data.listingStatus = "full";
        else if (existing.listingStatus === "full") data.listingStatus = "active";

        await tx.availabilityUpdate.create({
          data: {
            propertyId: id,
            previousBeds: existing.availableBeds,
            newBeds: nextAvailableBeds,
            updatedBy: isAdmin ? "admin" : "owner",
          },
        });

        if (existing.availableBeds === 0 && nextAvailableBeds > 0) {
          const savedRows = await tx.savedProperty.findMany({
            where: { propertyId: id },
            select: { studentId: true },
          });
          if (savedRows.length > 0) {
            await tx.notification.createMany({
              data: savedRows.map((row) => ({
                id: safeId("notif-avail"),
                role: "student" as const,
                recipientId: row.studentId,
                kind: "availability_alert" as const,
                title: "A PG you saved is now available.",
                description: `${existing.name} in ${existing.area} now has ${nextAvailableBeds} open ${nextAvailableBeds === 1 ? "bed" : "beds"}.`,
                href: `/property/${id}`,
                read: false,
              })),
            });
          }
        }
      }

      if (body.listingStatus) data.listingStatus = body.listingStatus;
      if (isAdmin && body.verificationStatus) {
        data.verificationStatus = body.verificationStatus;
        await tx.propertyVerification.create({
          data: {
            id: safeId("ver"),
            propertyId: id,
            adminId: auth.ctx.user.id,
            status: body.verificationStatus,
            notes: body.verificationNote ?? null,
          },
        });
      }
      if (isAdmin && body.verificationNote !== undefined) data.verificationNote = body.verificationNote;
      if (body.name) data.name = body.name;
      if (body.description) data.description = body.description;
      if (body.type) data.type = toDbAccommodationType(body.type);
      const nextGender = body.genderCategory ?? body.gender;
      if (nextGender) data.gender = toDbGender(nextGender);
      if (body.facilities !== undefined) data.facilities = body.facilities;
      if (body.houseRules !== undefined) data.houseRules = body.houseRules;
      if (body.noticePeriodDays !== undefined) data.noticePeriodDays = body.noticePeriodDays;
      if (body.languagesSpoken !== undefined) data.languagesSpoken = body.languagesSpoken;
      if (body.foodAvailable !== undefined) {
        data.foodAvailable = body.foodAvailable;
        if (body.foodAvailable === false) {
          data.foodTypes = [];
          data.dietaryOptions = [];
          data.foodIncluded = false;
          data.foodCharge = null;
        }
      }
      if (body.foodTypes !== undefined && body.foodAvailable !== false) {
        data.foodTypes = body.foodTypes;
      }
      if (body.dietaryOptions !== undefined && body.foodAvailable !== false) {
        data.dietaryOptions = body.dietaryOptions;
      }
      if (body.selfCookingAllowed !== undefined) data.selfCookingAllowed = body.selfCookingAllowed;
      if (body.kitchenAvailable !== undefined) data.kitchenAvailable = body.kitchenAvailable;
      if (body.curfewTime !== undefined) data.curfewTime = body.curfewTime;
      if (body.visitorPolicy !== undefined) {
        data.visitorPolicy = body.visitorPolicy;
        if (body.visitorPolicy !== "ALLOWED_UNTIL") {
          data.visitorTime = null;
        }
      }
      if (body.visitorTime !== undefined && effectiveVisitorPolicy === "ALLOWED_UNTIL") {
        data.visitorTime = body.visitorTime;
      }
      if (body.laundryOptions !== undefined) data.laundryOptions = body.laundryOptions;
      if (body.powerBackup !== undefined) data.powerBackup = body.powerBackup;
      if (body.nearestMainRoad !== undefined) {
        data.nearestMainRoad = body.nearestMainRoad?.trim() || null;
      }
      if (body.nearestBusStop !== undefined) {
        data.nearestBusStop = body.nearestBusStop?.trim() || null;
      }
      if (body.approxWalkTime !== undefined) data.approxWalkTime = body.approxWalkTime;
      if (body.twoWheelerParking !== undefined) data.twoWheelerParking = body.twoWheelerParking;
      if (body.shortStayAvailable !== undefined) {
        data.shortStayAvailable = body.shortStayAvailable;
        if (!body.shortStayAvailable) {
          data.shortStayDailyAvailable = false;
          data.shortStayWeeklyAvailable = false;
          data.shortStayDailyPrice = null;
          data.shortStayWeeklyPrice = null;
          data.shortStayMinimumNights = null;
          data.shortStayNotes = null;
        }
      }
      if (effectiveShortStay) {
        if (body.shortStayDailyAvailable !== undefined) {
          data.shortStayDailyAvailable = body.shortStayDailyAvailable;
          if (!body.shortStayDailyAvailable) data.shortStayDailyPrice = null;
        }
        if (body.shortStayWeeklyAvailable !== undefined) {
          data.shortStayWeeklyAvailable = body.shortStayWeeklyAvailable;
          if (!body.shortStayWeeklyAvailable) data.shortStayWeeklyPrice = null;
        }
        if (body.shortStayDailyPrice !== undefined && effectiveDailyAvail) {
          data.shortStayDailyPrice = body.shortStayDailyPrice;
        }
        if (body.shortStayWeeklyPrice !== undefined && effectiveWeeklyAvail) {
          data.shortStayWeeklyPrice = body.shortStayWeeklyPrice;
        }
        if (body.shortStayMinimumNights !== undefined) {
          data.shortStayMinimumNights = body.shortStayMinimumNights;
        }
        if (body.shortStayNotes !== undefined) {
          data.shortStayNotes = body.shortStayNotes?.trim() || null;
        }
      }
      if (body.entranceCctv !== undefined) data.entranceCctv = body.entranceCctv;
      if (body.securityGuard !== undefined) data.securityGuard = body.securityGuard;
      if (body.streetLighting !== undefined) data.streetLighting = body.streetLighting;
      if (body.secureEntrance !== undefined) data.secureEntrance = body.secureEntrance;
      if (body.drinkingWaterSource !== undefined) data.drinkingWaterSource = body.drinkingWaterSource;
      if (body.waterloggingStatus !== undefined) data.waterloggingStatus = body.waterloggingStatus;
      if (body.waterloggingNotes !== undefined) {
        data.waterloggingNotes = body.waterloggingNotes?.trim() || null;
      }
      if (body.foodCharge !== undefined && body.foodAvailable !== false) data.foodCharge = body.foodCharge;
      if (body.foodIncluded !== undefined && body.foodAvailable !== false) data.foodIncluded = body.foodIncluded;
      if (body.electricityCharge !== undefined) data.electricityCharge = body.electricityCharge;
      if (body.electricityIncluded !== undefined) data.electricityIncluded = body.electricityIncluded;
      if (body.maintenanceCharge !== undefined) data.maintenanceCharge = body.maintenanceCharge;
      if (body.maintenanceIncluded !== undefined) data.maintenanceIncluded = body.maintenanceIncluded;
      if (body.otherMonthlyCharge !== undefined) data.otherMonthlyCharge = body.otherMonthlyCharge;
      if (body.otherChargeLabel !== undefined) data.otherChargeLabel = body.otherChargeLabel;
      if (body.location) {
        data.address = body.location.address;
        data.area = body.location.area;
        data.city = body.location.city;
        data.state = body.location.state;
        data.pincode = body.location.pincode;
        data.placeId = body.location.placeId ?? null;
        data.lat = body.location.coordinates.lat;
        data.lng = body.location.coordinates.lng;
        data.locationId = matchedLocation?.id ?? null;

        if (body.nearbyColleges) {
          await tx.propertyCollegeDistance.deleteMany({ where: { propertyId: id } });
          if (body.nearbyColleges.length > 0) {
            await tx.propertyCollegeDistance.createMany({
              data: body.nearbyColleges.map((nc) => ({
                id: `${id}__${nc.collegeId}`,
                propertyId: id,
                collegeId: nc.collegeId,
                distanceKm: nc.distanceKm,
              })),
            });
          }
        }
      }

      const hasMaterialEdit =
        body.name !== undefined ||
        body.description !== undefined ||
        body.type !== undefined ||
        nextGender !== undefined ||
        body.location !== undefined ||
        body.facilities !== undefined ||
        body.houseRules !== undefined ||
        body.noticePeriodDays !== undefined ||
        body.languagesSpoken !== undefined ||
        body.foodAvailable !== undefined ||
        body.foodTypes !== undefined ||
        body.dietaryOptions !== undefined ||
        body.selfCookingAllowed !== undefined ||
        body.kitchenAvailable !== undefined ||
        body.curfewTime !== undefined ||
        body.visitorPolicy !== undefined ||
        body.visitorTime !== undefined ||
        body.laundryOptions !== undefined ||
        body.powerBackup !== undefined ||
        body.nearestMainRoad !== undefined ||
        body.nearestBusStop !== undefined ||
        body.approxWalkTime !== undefined ||
        body.twoWheelerParking !== undefined ||
        body.shortStayAvailable !== undefined ||
        body.shortStayDailyAvailable !== undefined ||
        body.shortStayWeeklyAvailable !== undefined ||
        body.shortStayDailyPrice !== undefined ||
        body.shortStayWeeklyPrice !== undefined ||
        body.shortStayMinimumNights !== undefined ||
        body.shortStayNotes !== undefined ||
        body.entranceCctv !== undefined ||
        body.securityGuard !== undefined ||
        body.streetLighting !== undefined ||
        body.secureEntrance !== undefined ||
        body.drinkingWaterSource !== undefined ||
        body.waterloggingStatus !== undefined ||
        body.waterloggingNotes !== undefined ||
        body.foodCharge !== undefined ||
        body.foodIncluded !== undefined ||
        body.electricityCharge !== undefined ||
        body.electricityIncluded !== undefined ||
        body.maintenanceCharge !== undefined ||
        body.maintenanceIncluded !== undefined ||
        body.otherMonthlyCharge !== undefined ||
        body.otherChargeLabel !== undefined;

      if (!isAdmin && existing.verificationStatus === "verified" && hasMaterialEdit) {
        data.verificationStatus = "pending";
        data.verificationNote = null;
        await tx.notification.create({
          data: {
            id: safeId("notif-admin-reverify"),
            role: "admin",
            kind: "verification",
            title: "Verified listing edited — re-verification needed",
            description: `${body.name ?? existing.name} in ${existing.area} was updated by the owner and returned to pending review.`,
            href: "/admin/verification",
            read: false,
          },
        });
      }

      return tx.property.update({
        where: { id },
        data,
        include: {
          rooms: true,
          images: true,
          nearbyColleges: { include: { college: true } },
          reviews: true,
        },
      });
    });

    return privateJson(mapPropertyFromDb(updated));
  } catch (err) {
    return handleApiError("PATCH /api/properties/[id]", err);
  }
}

export async function DELETE(request: Request, { params }: { params: Params }) {
  const limited = checkRateLimit(request, "properties:delete", 15, 60_000);
  if (limited) return limited;

  const auth = await requireActiveAccount(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    if (!id || id.length > 100) {
      return privateJson({ error: "Invalid property ID." }, { status: 400 });
    }
    const prisma = await getDb();
    const existing = await prisma.property.findUnique({
      where: { id },
      select: {
        ownerId: true,
        images: { select: { url: true } },
      },
    });
    if (!existing) {
      return privateJson({ error: "Property not found." }, { status: 404 });
    }
    if (auth.ctx.role !== "admin" && existing.ownerId !== auth.ctx.user.id) {
      return privateJson({ error: "Forbidden." }, { status: 403 });
    }

    const storagePaths = existing.images
      .map((img) => extractOwnedStoragePath(img.url, existing.ownerId))
      .filter((p): p is string => Boolean(p));

    await prisma.property.delete({ where: { id } });

    // Best-effort cleanup of corresponding Supabase Storage objects (never fails already-deleted DB record)
    let storageCleanupWarning = false;
    if (storagePaths.length > 0) {
      try {
        const client =
          auth.ctx.role === "admin" && isSupabaseAdminConfigured()
            ? createAdminClient()
            : await createSupabaseServerClient();
        const { error: rmError } = await client.storage
          .from("property-images")
          .remove(storagePaths);
        if (rmError) {
          storageCleanupWarning = true;
          console.error("DELETE /api/properties/[id] storage cleanup failed:", rmError.name);
        }
      } catch (storageErr) {
        storageCleanupWarning = true;
        console.error(
          "DELETE /api/properties/[id] storage cleanup exception:",
          storageErr instanceof Error ? storageErr.name : "ERROR"
        );
      }
    }

    return privateJson({ ok: true, storageCleanupWarning });
  } catch (err) {
    return handleApiError("DELETE /api/properties/[id]", err);
  }
}
