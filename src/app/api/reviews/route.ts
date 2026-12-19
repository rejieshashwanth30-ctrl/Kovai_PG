import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { reviewCreateSchema, reviewReplySchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "reviews:create", 5, 60_000);
  if (limited) return limited;

  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = (await request.json()) as { action?: string };
    const prisma = await getDb();

    if (raw.action === "reply") {
      const parsed = reviewReplySchema.safeParse(raw);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid reply." }, { status: 400 });
      }
      const review = await prisma.review.findUnique({
        where: { id: parsed.data.reviewId },
        include: { property: { select: { ownerId: true } } },
      });
      if (!review) {
        return NextResponse.json({ error: "Review not found." }, { status: 404 });
      }
      if (auth.ctx.role !== "admin" && review.property.ownerId !== auth.ctx.user.id) {
        return NextResponse.json({ error: "Forbidden." }, { status: 403 });
      }
      await prisma.review.update({
        where: { id: review.id },
        data: { ownerReply: parsed.data.message, ownerRepliedAt: new Date() },
      });
      return NextResponse.json({ ok: true });
    }

    const parsed = reviewCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid review details.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    // Require genuine enquiry before posting a review
    const enquiry = await prisma.enquiry.findFirst({
      where: { propertyId: parsed.data.propertyId, studentId: auth.ctx.user.id },
    });
    if (!enquiry && auth.ctx.role !== "admin") {
      return NextResponse.json(
        { error: "Only students who have enquired about this property can submit a review." },
        { status: 403 }
      );
    }

    const studentName =
      (typeof auth.ctx.user.user_metadata?.full_name === "string" &&
        auth.ctx.user.user_metadata.full_name.trim()) ||
      "Verified student";

    await prisma.$transaction(async (tx) => {
      await tx.review.create({
        data: {
          id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          propertyId: parsed.data.propertyId,
          studentName,
          college: "Verified enquiry",
          rating: parsed.data.rating,
          comment: parsed.data.comment,
          roomContext: parsed.data.roomContext ?? null,
          stayedDuration: "Verified enquiry",
        },
      });
      const reviews = await tx.review.findMany({ where: { propertyId: parsed.data.propertyId } });
      const avg = reviews.reduce((s, r) => s + Number(r.rating), 0) / reviews.length;
      await tx.property.update({
        where: { id: parsed.data.propertyId },
        data: { rating: Math.round(avg * 10) / 10, reviewsCount: reviews.length },
      });
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error("POST /api/reviews failed:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
