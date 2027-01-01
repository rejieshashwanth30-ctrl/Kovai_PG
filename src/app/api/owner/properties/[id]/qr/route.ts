import QRCode from "qrcode";
import { getDb } from "@/lib/db";
import { requireActiveAccount } from "@/lib/auth-server";
import { buildCanonicalQrUrl, isPropertyQrEligible } from "@/lib/qr-standee";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson } from "@/lib/api-error";

type Params = Promise<{ id: string }>;

/**
 * Generates a print-ready QR code on the server strictly for an authenticated
 * Owner (of that property) or Admin, and ONLY when the property is verified and active/full.
 * Always encodes the canonical production HTTPS URL (`https://www.kovaipg.site/property/[id]?src=qr`).
 */
export async function GET(request: Request, { params }: { params: Params }) {
  const limited = checkRateLimit(request, "owner:qr", 30, 60_000);
  if (limited) return limited;

  const auth = await requireActiveAccount(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    if (!id || id.length > 100) {
      return privateJson({ error: "Invalid property ID." }, { status: 400 });
    }

    const prisma = await getDb();
    const property = await prisma.property.findUnique({
      where: { id },
      select: {
        id: true,
        slug: true,
        name: true,
        area: true,
        ownerId: true,
        verificationStatus: true,
        listingStatus: true,
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          take: 1,
          select: { url: true },
        },
      },
    });

    if (!property) {
      return privateJson({ error: "Property not found." }, { status: 404 });
    }

    // Strict IDOR protection: Owner A cannot generate a QR standee for Owner B's listing
    if (auth.ctx.role !== "admin" && property.ownerId !== auth.ctx.user.id) {
      return privateJson({ error: "Forbidden." }, { status: 403 });
    }

    if (!isPropertyQrEligible(property)) {
      return privateJson(
        { error: "QR Standee is available only for verified active properties." },
        { status: 409 }
      );
    }

    const qrUrl = buildCanonicalQrUrl(property.id);
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action") === "download" ? "download" : "preview";

    const [qrPngDataUrl, qrSvg] = await Promise.all([
      QRCode.toDataURL(qrUrl, {
        errorCorrectionLevel: "M",
        margin: 4,
        width: 640,
        color: { dark: "#0f172a", light: "#ffffff" },
      }),
      QRCode.toString(qrUrl, {
        type: "svg",
        errorCorrectionLevel: "M",
        margin: 4,
        color: { dark: "#0f172a", light: "#ffffff" },
      }),
    ]);

    // Server-side analytics recording (non-fatal if event insert hiccups)
    await prisma.propertyAnalyticsEvent
      .create({
        data: {
          propertyId: property.id,
          type: action === "download" ? "QR_DOWNLOAD" : "QR_PREVIEW",
        },
      })
      .catch(() => {});

    return privateJson({
      propertyId: property.id,
      slug: property.slug,
      propertyName: property.name,
      area: property.area,
      primaryImageUrl: property.images[0]?.url ?? null,
      qrUrl,
      displayDomain: "www.kovaipg.site",
      qrPngDataUrl,
      qrSvgDataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`,
    });
  } catch (err) {
    return handleApiError("GET /api/owner/properties/[id]/qr", err, "Could not generate QR standee.");
  }
}
