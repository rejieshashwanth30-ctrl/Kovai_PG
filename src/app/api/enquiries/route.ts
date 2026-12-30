import { getDb } from "@/lib/db";
import { requireActiveAccount } from "@/lib/auth-server";
import { enquiryCreateSchema } from "@/lib/validation";
import { mapEnquiryFromDb } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson, safeId } from "@/lib/api-error";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "enquiries:create", 6, 60_000);
  if (limited) return limited;

  const auth = await requireActiveAccount();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = enquiryCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return privateJson(
        { error: "Invalid enquiry details.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const moveInDate = new Date(`${body.preferredMoveInDate}T00:00:00.000Z`);
    if (
      Number.isNaN(moveInDate.getTime()) ||
      moveInDate.toISOString().slice(0, 10) !== body.preferredMoveInDate
    ) {
      return privateJson({ error: "Please select a valid move-in date." }, { status: 400 });
    }
    const prisma = await getDb();
    const property = await prisma.property.findUnique({
      where: { id: body.propertyId },
      include: {
        owner: { select: { id: true, name: true, status: true } },
        rooms: { select: { label: true } },
      },
    });

    if (
      !property ||
      property.verificationStatus !== "verified" ||
      (property.listingStatus !== "active" && property.listingStatus !== "full") ||
      property.owner.status !== "active"
    ) {
      return privateJson({ error: "Property not found." }, { status: 404 });
    }

    // Validate requested room type actually belongs to the selected property
    const matchedRoom = property.rooms.find(
      (r) => r.label.trim().toLowerCase() === body.roomTypeLabel.trim().toLowerCase()
    );
    if (!matchedRoom) {
      return privateJson(
        { error: "Please select a valid room type offered by this property." },
        { status: 400 }
      );
    }

    // Derive student identity strictly from verified server session
    const studentId = auth.ctx.user.id;
    const studentEmail = (auth.ctx.user.email ?? `${studentId}@kovaipg.invalid`).toLowerCase();

    const existingStudent = await prisma.student.findUnique({ where: { id: studentId } });
    if (!existingStudent) {
      const emailConflict = await prisma.student.findUnique({
        where: { email: studentEmail },
        select: { id: true },
      });
      if (emailConflict) {
        return privateJson({ error: "Profile conflict. Please contact support." }, { status: 409 });
      }
    }

    const fallbackBootstrapName =
      (typeof auth.ctx.user.user_metadata?.full_name === "string" &&
        auth.ctx.user.user_metadata.full_name.trim().slice(0, 120)) ||
      "Student";

    const student =
      existingStudent ??
      (await prisma.student.create({
        data: {
          id: studentId,
          name: fallbackBootstrapName,
          email: studentEmail,
          requiredFacilities: [],
          status: "active",
        },
      }));

    if (student.status === "suspended") {
      return privateJson(
        { error: "This account is currently suspended. Please contact Kovai PG administration." },
        { status: 403 }
      );
    }

    const fallbackMessage =
      body.message.trim() ||
      `Hi, I am interested in the ${matchedRoom.label} room at ${property.name} (budget ${body.budget}/month). Is it currently available?`;

    // Prevent duplicate spam enquiry for the exact same property + room within 10 minutes
    const recentDup = await prisma.enquiry.findFirst({
      where: {
        studentId: student.id,
        propertyId: property.id,
        roomTypeLabel: matchedRoom.label,
        createdAt: { gte: new Date(Date.now() - 10 * 60_000) },
      },
    });
    if (recentDup) {
      return privateJson(
        { error: "You already sent an enquiry for this room recently." },
        { status: 409 }
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const enq = await tx.enquiry.create({
        data: {
          id: safeId("enq"),
          propertyId: property.id,
          propertyName: property.name,
          propertyArea: property.area,
          studentId: student.id,
          studentName: student.name,
          studentEmail: student.email,
          ownerId: property.ownerId,
          roomTypeLabel: matchedRoom.label,
          budget: body.budget,
          occupants: body.occupants ?? 1,
          foodPreference: body.foodPreference ?? null,
          acPreference: body.acPreference ?? null,
          preferredMoveInDate: moveInDate,
          message: fallbackMessage,
          status: "sent",
          timeline: {
            create: {
              status: "sent",
              note: `Enquiry sent to ${property.owner.name}`,
            },
          },
        },
        include: { timeline: true },
      });

      await tx.property.update({
        where: { id: property.id },
        data: { enquiriesCount: { increment: 1 } },
      });
      await tx.student.update({
        where: { id: student.id },
        data: { enquiriesCount: { increment: 1 } },
      });
      await tx.propertyAnalyticsEvent.create({
        data: { propertyId: property.id, type: "ENQUIRY_SENT" },
      });
      await tx.notification.create({
        data: {
          id: safeId("notif-enq"),
          role: "owner",
          recipientId: property.ownerId,
          kind: "enquiry",
          title: "New Enquiry",
          description: `${student.name} sent a new enquiry for ${property.name} (${matchedRoom.label}).`,
          href: "/owner/enquiries",
          read: false,
        },
      });

      return enq;
    });

    return privateJson(mapEnquiryFromDb(created), { status: 201 });
  } catch (err) {
    return handleApiError("POST /api/enquiries", err);
  }
}
