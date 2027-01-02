import crypto from "node:crypto";
import { isValidVisitorId } from "@/lib/visitor-analytics";

const SIGNED_PREFIX = "v1";

/**
 * Optional server-only HMAC signing secret (never expose via NEXT_PUBLIC_*).
 * When configured (min 16 chars), `kovaipg_vid` cookies are issued as
 * `v1.<uuid-v4>.<hmac-sha256-base64url>` and verified in constant time.
 * When omitted, cookies use validated server-issued UUID v4 tokens.
 */
let warnedMissingSecret = false;

function getSigningSecret(): string | null {
  const secret = process.env.VISITOR_COOKIE_SECRET?.trim() ?? "";
  if (secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production" && !warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "VISITOR_COOKIE_SECRET is not configured in production; issuing unsigned UUID v4 visitor cookies. Configure a 32+ char server-only secret to enable HMAC signing."
    );
  }
  return null;
}

function signUuid(uuid: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${SIGNED_PREFIX}.${uuid}`)
    .digest("base64url");
}

export function isVisitorCookieSigningEnabled(): boolean {
  return getSigningSecret() !== null;
}

export function mintVisitorCookieValue(visitorId: string = crypto.randomUUID()): {
  visitorId: string;
  cookieValue: string;
} {
  const secret = getSigningSecret();
  if (!secret) {
    return { visitorId, cookieValue: visitorId };
  }
  return {
    visitorId,
    cookieValue: `${SIGNED_PREFIX}.${visitorId}.${signUuid(visitorId, secret)}`,
  };
}

/**
 * Validates and extracts the opaque UUID v4 visitor identity from a raw cookie value.
 * Returns `null` when missing, malformed, or failing HMAC verification.
 */
export function parseAndVerifyVisitorCookie(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 200) return null;

  const secret = getSigningSecret();
  if (!secret) {
    return isValidVisitorId(trimmed) ? trimmed : null;
  }

  const parts = trimmed.split(".");
  if (parts.length !== 3 || parts[0] !== SIGNED_PREFIX) return null;
  const uuid = parts[1] ?? "";
  const providedSig = parts[2] ?? "";
  if (!isValidVisitorId(uuid) || !providedSig) return null;

  const expectedSig = signUuid(uuid, secret);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return null;
  if (!crypto.timingSafeEqual(a, b)) return null;

  return uuid;
}
