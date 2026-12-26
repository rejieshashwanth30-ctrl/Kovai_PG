import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireActiveAccount } from "@/lib/auth-server";
import { handleApiError, privateJson } from "@/lib/api-error";
import { checkRateLimit } from "@/lib/rate-limit";

type Params = Promise<{ propertyId: string }>;

/**
 * Controlled server-side WhatsApp contact redirect for verified public listings.
 * Raw owner WhatsApp phone digits are NEVER exposed via GET /api/marketplace.
 * Requires an authenticated active account + rate limit to prevent scraping.
 */
export async function GET(request: Request, { params }: { params: Params }) {
  const limited = checkRateLimit(request, "contact:owner:whatsapp", 15, 60_000);
  if (limited) return limited;

  const auth = await requireActiveAccount();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { propertyId } = await params;
    if (!propertyId || propertyId.length > 100) {
      return privateJson({ error: "Invalid property ID." }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const roomParam = (searchParams.get("room") ?? "").trim().slice(0, 60);

    const prisma = await getDb();
    const property = await prisma.property.findUnique({
      where: { id: propertyId },
      select: {
        id: true,
        name: true,
        area: true,
        verificationStatus: true,
        listingStatus: true,
        owner: {
          select: {
            whatsappRef: true,
            status: true,
          },
        },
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

    const digits = (property.owner.whatsappRef ?? "").replace(/\D/g, "");
    if (digits.length < 10) {
      return privateJson(
        { error: "WhatsApp contact is not available for this listing. Please send an enquiry instead." },
        { status: 404 }
      );
    }

    const normalizedTarget = digits.length === 10 ? `91${digits}` : digits.slice(0, 15);
    const roomPart = roomParam ? `the ${roomParam} room` : "a room";
    const message = `Hi, I found your property "${property.name}" (${property.area}) on Kovai PG. I am interested in ${roomPart}. Is it currently available?`;
    const waUrl = `https://wa.me/${normalizedTarget}?text=${encodeURIComponent(message)}`;

    await prisma.$transaction([
      prisma.propertyAnalyticsEvent.create({
        data: { propertyId: property.id, type: "WHATSAPP_CLICK" },
      }),
      prisma.property.update({
        where: { id: property.id },
        data: {
          whatsappClicksCount: { increment: 1 },
          contactClicksCount: { increment: 1 },
        },
      }),
    ]);

    return NextResponse.redirect(waUrl, {
      status: 302,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (err) {
    return handleApiError("GET /api/contact/owner/[propertyId]", err);
  }
}
