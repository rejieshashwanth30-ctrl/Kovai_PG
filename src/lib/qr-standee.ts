const CANONICAL_PRODUCTION_ORIGIN = "https://www.kovaipg.site";

/**
 * Returns the canonical public HTTPS origin used in printed QR standees.
 * NEVER uses localhost, request Host headers, or preview Vercel deployment domains.
 */
export function getCanonicalQrOrigin(): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
  if (configured) {
    try {
      const parsed = new URL(configured);
      const isVercelPreview = parsed.hostname.endsWith(".vercel.app");
      const isLocal =
        parsed.hostname === "localhost" ||
        parsed.hostname === "127.0.0.1" ||
        parsed.hostname.endsWith(".local");
      if (parsed.protocol === "https:" && !isVercelPreview && !isLocal) {
        return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "");
      }
    } catch {
      // Fall back to canonical production domain
    }
  }
  return CANONICAL_PRODUCTION_ORIGIN;
}

/**
 * Builds the canonical public URL encoded inside a PG QR Standee.
 * Strictly routes to the existing public `/property/[id]` page with `?src=qr` attribution.
 * Never encodes phone numbers, secrets, tokens, or private/admin paths.
 */
export function buildCanonicalQrUrl(propertyId: string): string {
  const cleanId = propertyId.trim();
  if (!cleanId || cleanId.length > 100 || /[\\/\0?#\s]/.test(cleanId)) {
    throw new Error("Invalid property identifier for QR URL.");
  }
  return `${getCanonicalQrOrigin()}/property/${encodeURIComponent(cleanId)}?src=qr`;
}

/**
 * A QR standee may ONLY be generated or shared publicly for verified active/full listings.
 */
export function isPropertyQrEligible(property: {
  verificationStatus?: string | null;
  listingStatus?: string | null;
}): boolean {
  return (
    property.verificationStatus === "verified" &&
    (property.listingStatus === "active" || property.listingStatus === "full")
  );
}
