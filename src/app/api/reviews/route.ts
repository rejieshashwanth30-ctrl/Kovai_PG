import { getDb } from "@/lib/db";
import { requireActiveAccount } from "@/lib/auth-server";
import { reviewCreateSchema, reviewReplySchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { getPrismaErrorCode, handleApiError, privateJson, safeId } from "@/lib/api-error";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "reviews:create", 5, 60_000);
  if (limited) return limited;

  const auth = await requireActiveAccount();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = (await request.json()) as { action?: string };
    const prisma = await getDb();

    if (raw.action === "reply") {
      const parsed = reviewReplySchema.safeParse(raw);
      if (!parsed.success) {
        return privateJson({ error: "Invalid reply." }, { status: 400 });
      }
      const review = await prisma.review.findUnique({
        where: { id: parsed.data.reviewId },
        include: {
          property: { select: { id: true, name: true, ownerId: true, owner: { select: { name: true } } } },
        },
      });
      if (!review) {
        return privateJson({ error: "Review not found." }, { status: 404 });
      }
      if (auth.ctx.role !== "admin" && review.property.ownerId !== auth.ctx.user.id) {
        return privateJson({ error: "Forbidden." }, { status: 403 });
      }

      await prisma.$transaction(async (tx) => {
        await tx.review.update({
          where: { id: review.id },
          data: { ownerReply: parsed.data.message, ownerRepliedAt: new Date() },
        });

        if (review.studentId) {
          await tx.notification.create({
            data: {
              id: safeId("notif-rev-reply"),
              role: "student",
              recipientId: review.studentId,
              kind: "review",
              title: "Owner replied to your review",
              description: `${review.property.owner.name} replied to your review on ${review.property.name}.`,
              href: `/property/${review.property.id}`,
              read: false,
            },
          });
        }
      });

      return privateJson({ ok: true });
    }

    const parsed = reviewCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return privateJson(
        { error: "Invalid review details.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    // Property must be verified and publicly visible
    const property = await prisma.property.findUnique({
      where: { id: parsed.data.propertyId },
      select: { id: true, name: true, ownerId: true, verificationStatus: true, listingStatus: true },
    });
    if (
      !property ||
      property.verificationStatus !== "verified" ||
      (property.listingStatus !== "active" && property.listingStatus !== "full")
    ) {
      return privateJson({ error: "Property not found." }, { status: 404 });
    }

    // Require genuine enquiry before posting a review
    const studentId = auth.ctx.user.id;
    const enquiry = await prisma.enquiry.findFirst({
      where: { propertyId: property.id, studentId },
      select: { id: true },
    });
    if (!enquiry && auth.ctx.role !== "admin") {
      return privateJson(
        { error: "Only students who have enquired about this property can submit a review." },
        { status: 403 }
      );
    }

    // Check existing review early for clear 409 error
    const existingReview = await prisma.review.findFirst({
      where: { propertyId: property.id, studentId },
      select: { id: true },
    });
    if (existingReview) {
      return privateJson(
        { error: "You have already submitted a review for this property." },
        { status: 409 }
      );
    }

    // Derive display name from Neon Student record (never trust user-editable user_metadata.full_name)
    const studentRow = await prisma.student.findUnique({
      where: { id: studentId },
      select: { name: true, status: true },
    });
    if (studentRow?.status === "suspended") {
      return privateJson(
        { error: "This account is currently suspended. Please contact Kovai PG administration." },
        { status: 403 }
      );
    }
    const studentName = studentRow?.name?.trim() || "Verified student";

    await prisma.$transaction(async (tx) => {
      await tx.review.create({
        data: {
          id: safeId("rev"),
          propertyId: property.id,
          studentId,
          studentName,
          college: "Verified enquiry",
          rating: parsed.data.rating,
          comment: parsed.data.comment,
          roomContext: parsed.data.roomContext ?? null,
          stayedDuration: "Verified enquiry",
        },
      });
      const reviews = await tx.review.findMany({ where: { propertyId: property.id }, select: { rating: true } });
      const avg = reviews.reduce((s, r) => s + Number(r.rating), 0) / reviews.length;
      await tx.property.update({
        where: { id: property.id },
        data: { rating: Math.round(avg * 10) / 10, reviewsCount: reviews.length },
      });
      await tx.notification.create({
        data: {
          id: safeId("notif-rev"),
          role: "owner",
          recipientId: property.ownerId,
          kind: "review",
          title: "New student review",
          description: `${studentName} left a ${parsed.data.rating}-star review on ${property.name}.`,
          href: `/property/${property.id}`,
          read: false,
        },
      });
    });

    return privateJson({ ok: true }, { status: 201 });
  } catch (err) {
    if (getPrismaErrorCode(err) === "P2002") {
      return privateJson(
        { error: "You have already submitted a review for this property." },
        { status: 409 }
      );
    }
    return handleApiError("POST /api/reviews", err);
  }
}
