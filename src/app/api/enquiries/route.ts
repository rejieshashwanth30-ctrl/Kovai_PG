import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { enquiryCreateSchema } from "@/lib/validation";
import { mapEnquiryFromDb } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "enquiries:create", 6, 60_000);
  if (limited) return limited;

  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = enquiryCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid enquiry details.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const prisma = await getDb();
    const property = await prisma.property.findUnique({
      where: { id: body.propertyId },
      include: { owner: true },
    });

    if (
      !property ||
      property.verificationStatus !== "verified" ||
      (property.listingStatus !== "active" && property.listingStatus !== "full")
    ) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    // Derive student identity strictly from verified server session
    const studentId = auth.ctx.user.id;
    const studentName =
      (typeof auth.ctx.user.user_metadata?.full_name === "string" &&
        auth.ctx.user.user_metadata.full_name.trim()) ||
      "Student";
    const studentEmail = auth.ctx.user.email ?? `${studentId}@kovaipg.invalid`;

    const existingStudent = await prisma.student.findUnique({ where: { id: studentId } });
    if (!existingStudent) {
      const emailConflict = await prisma.student.findUnique({ where: { email: studentEmail }, select: { id: true } });
      if (emailConflict) {
        return NextResponse.json({ error: "Profile conflict. Please contact support." }, { status: 409 });
      }
    }

    const student =
      existingStudent ??
      (await prisma.student.create({
        data: {
          id: studentId,
          name: studentName,
          email: studentEmail,
          requiredFacilities: [],
          status: "active",
        },
      }));

    // Ensure owner exists (derived strictly from DB property record, never from client)
    const fallbackMessage =
      body.message.trim() ||
      `Hi, I am interested in the ${body.roomTypeLabel} room at ${property.name} (budget ${body.budget}/month). Is it currently available?`;

    // Prevent duplicate spam enquiry for the exact same property + room within 10 minutes
    const recentDup = await prisma.enquiry.findFirst({
      where: {
        studentId: student.id,
        propertyId: property.id,
        roomTypeLabel: body.roomTypeLabel,
        createdAt: { gte: new Date(Date.now() - 10 * 60_000) },
      },
    });
    if (recentDup) {
      return NextResponse.json(
        { error: "You already sent an enquiry for this room recently." },
        { status: 409 }
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const enq = await tx.enquiry.create({
        data: {
          id: `enq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          propertyId: property.id,
          propertyName: property.name,
          propertyArea: property.area,
          studentId: student.id,
          studentName: student.name,
          studentEmail: student.email,
          ownerId: property.ownerId,
          roomTypeLabel: body.roomTypeLabel,
          budget: body.budget,
          occupants: body.occupants ?? 1,
          foodPreference: body.foodPreference ?? null,
          acPreference: body.acPreference ?? null,
          preferredMoveInDate: new Date(body.preferredMoveInDate),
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
          id: `notif-enq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: "owner",
          recipientId: property.ownerId,
          kind: "enquiry",
          title: "New Enquiry",
          description: `${student.name} sent a new enquiry for ${property.name} (${body.roomTypeLabel}).`,
          href: "/owner/enquiries",
          read: false,
        },
      });

      return enq;
    });

    return NextResponse.json(mapEnquiryFromDb(created), { status: 201 });
  } catch (err) {
    console.error("POST /api/enquiries failed:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
