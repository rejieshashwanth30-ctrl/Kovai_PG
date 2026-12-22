import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAuthenticatedContext, requireRole } from "@/lib/auth-server";
import { getFirstValidationMessage, propertyPatchSchema } from "@/lib/validation";
import { mapPropertyFromDb, toDbAccommodationType, toDbGender } from "@/lib/prisma-mappers";

type Params = Promise<{ id: string }>;

export async function GET(_request: Request, { params }: { params: Params }) {
  try {
    const { id } = await params;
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

    if (!isPubliclyVisible) {
      const ctx = await getAuthenticatedContext();
      const canInspectUnapproved =
        ctx && (ctx.role === "admin" || ctx.user.id === property.ownerId);
      if (!canInspectUnapproved) {
        return NextResponse.json({ error: "Property not found." }, { status: 404 });
      }
    }
    return NextResponse.json(mapPropertyFromDb(property), {
      headers: { "Cache-Control": isPubliclyVisible ? "no-store" : "private, no-store" },
    });
  } catch (err) {
    console.error("GET /api/properties/[id] failed:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Params }) {
  const auth = await requireRole(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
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
      return NextResponse.json(
        {
          error: getFirstValidationMessage(parsed.error, "Invalid update payload."),
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const prisma = await getDb();
    const existing = await prisma.property.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    // Strict IDOR protection: Owner can only modify their OWN property
    const isAdmin = auth.ctx.role === "admin";
    if (!isAdmin && existing.ownerId !== auth.ctx.user.id) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    // Only Admin can verify, reject, request changes, or suspend a listing
    if ((body.verificationStatus !== undefined || body.verificationNote !== undefined) && !isAdmin) {
      return NextResponse.json({ error: "Only administrators can modify verification status." }, { status: 403 });
    }
    if (body.listingStatus === "suspended" && !isAdmin) {
      return NextResponse.json({ error: "Only administrators can suspend listings." }, { status: 403 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const data: Record<string, unknown> = {};

      if (typeof body.availableBeds === "number") {
        // Prevent availableBeds exceeding totalBeds
        const bounded = Math.max(0, Math.min(existing.totalBeds, body.availableBeds));
        const nextStatus = bounded === 0 ? "full" : bounded <= 2 ? "limited" : "available";
        data.availableBeds = bounded;
        data.availabilityStatus = nextStatus;
        data.availabilityUpdatedAt = new Date();
        data.availabilityUpdatedBy = isAdmin ? "admin" : "owner";
        if (bounded === 0) data.listingStatus = "full";
        else if (existing.listingStatus === "full") data.listingStatus = "active";

        await tx.availabilityUpdate.create({
          data: {
            propertyId: id,
            previousBeds: existing.availableBeds,
            newBeds: bounded,
            updatedBy: isAdmin ? "admin" : "owner",
          },
        });

        if (existing.availableBeds === 0 && bounded > 0) {
          const savedRows = await tx.savedProperty.findMany({
            where: { propertyId: id },
            select: { studentId: true },
          });
          if (savedRows.length > 0) {
            await tx.notification.createMany({
              data: savedRows.map((row, idx) => ({
                id: `notif-avail-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
                role: "student" as const,
                recipientId: row.studentId,
                kind: "availability_alert" as const,
                title: "A PG you saved is now available.",
                description: `${existing.name} in ${existing.area} now has ${bounded} open ${bounded === 1 ? "bed" : "beds"}.`,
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
            id: `ver-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
      if (body.foodCharge !== undefined) data.foodCharge = body.foodCharge;
      if (body.foodIncluded !== undefined) data.foodIncluded = body.foodIncluded;
      if (body.electricityCharge !== undefined) data.electricityCharge = body.electricityCharge;
      if (body.electricityIncluded !== undefined) data.electricityIncluded = body.electricityIncluded;
      if (body.maintenanceCharge !== undefined) data.maintenanceCharge = body.maintenanceCharge;
      if (body.maintenanceIncluded !== undefined) data.maintenanceIncluded = body.maintenanceIncluded;
      if (body.otherMonthlyCharge !== undefined) data.otherMonthlyCharge = body.otherMonthlyCharge;
      if (body.otherChargeLabel !== undefined) data.otherChargeLabel = body.otherChargeLabel;

      // Material edits by an Owner on a verified listing MUST return to pending for re-verification.
      // Non-material availability updates (availableBeds / active|paused|full) keep verification intact.
      const hasMaterialEdit =
        body.name !== undefined ||
        body.description !== undefined ||
        body.type !== undefined ||
        nextGender !== undefined ||
        body.facilities !== undefined ||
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
            id: `notif-admin-reverify-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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

    return NextResponse.json(mapPropertyFromDb(updated));
  } catch (err) {
    console.error("PATCH /api/properties/[id] failed:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Params }) {
  const auth = await requireRole(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const prisma = await getDb();
    const existing = await prisma.property.findUnique({ where: { id }, select: { ownerId: true } });
    if (!existing) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }
    if (auth.ctx.role !== "admin" && existing.ownerId !== auth.ctx.user.id) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    await prisma.property.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/properties/[id] failed:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
