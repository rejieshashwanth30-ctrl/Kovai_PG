import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson, safeId } from "@/lib/api-error";
import {
  VISITOR_COOKIE_NAME,
  buildVisitorCookieOptions,
  getKolkataDateKey,
  isLikelyBot,
  isTrackablePublicPath,
  normalizeTrackedPath,
  parseDateKeyToUtcDate,
  readCookieFromHeader,
  sanitizeReferrerHost,
  visitorPingSchema,
} from "@/lib/visitor-analytics";
import {
  mintVisitorCookieValue,
  parseAndVerifyVisitorCookie,
} from "@/lib/visitor-cookie";

function isSecureCookie(request: Request): boolean {
  return (
    process.env.NODE_ENV === "production" ||
    request.headers.get("x-forwarded-proto") === "https" ||
    request.url.startsWith("https://")
  );
}

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "analytics:visitor", 40, 60_000);
  if (limited) return limited;

  if (isLikelyBot(request.headers.get("user-agent"))) {
    return privateJson({ ok: true, ignored: true });
  }

  try {
    const raw = await request.json();
    const parsed = visitorPingSchema.safeParse(raw);
    if (!parsed.success) {
      return privateJson({ error: "Invalid visitor event payload." }, { status: 400 });
    }

    const path = normalizeTrackedPath(parsed.data.path);
    if (!path || !isTrackablePublicPath(path)) {
      return privateJson({ ok: true, ignored: true });
    }

    const referrerHost = sanitizeReferrerHost(parsed.data.referrer);
    const secure = isSecureCookie(request);
    const rawCookie = readCookieFromHeader(request.headers.get("cookie"), VISITOR_COOKIE_NAME);
    const verifiedVisitorId = parseAndVerifyVisitorCookie(rawCookie);

    // If cookie is absent OR invalid/tampered, silently issue a fresh valid server-side identity
    const shouldSetCookie = verifiedVisitorId === null;
    const minted = shouldSetCookie ? mintVisitorCookieValue() : null;
    const visitorId = verifiedVisitorId ?? minted!.visitorId;
    const cookieValue = minted?.cookieValue ?? "";

    // Server timestamp only — never trust client timestamps
    const now = new Date();
    const todayDate = parseDateKeyToUtcDate(getKolkataDateKey(now));
    const visitorRowId = safeId("av");
    const dayRowId = safeId("avd");

    // Single atomic CTE upsert: race-condition safe across concurrent tabs & serverless instances.
    // GREATEST(...) prevents an older request from overwriting a newer last_seen_at.
    // `is_new` is derived atomically from first_seen_at in Asia/Kolkata inside PostgreSQL.
    const prisma = await getDb();
    await prisma.$executeRaw`
      WITH upserted_visitor AS (
        INSERT INTO "anonymous_visitors" (
          "id",
          "visitor_id",
          "first_seen_at",
          "last_seen_at",
          "first_path",
          "last_path",
          "first_referrer",
          "page_views",
          "created_at",
          "updated_at"
        )
        VALUES (
          ${visitorRowId},
          ${visitorId},
          ${now}::timestamptz,
          ${now}::timestamptz,
          ${path},
          ${path},
          ${referrerHost},
          1,
          ${now}::timestamptz,
          ${now}::timestamptz
        )
        ON CONFLICT ("visitor_id") DO UPDATE SET
          "last_seen_at" = GREATEST("anonymous_visitors"."last_seen_at", EXCLUDED."last_seen_at"),
          "last_path" = EXCLUDED."last_path",
          "page_views" = "anonymous_visitors"."page_views" + 1,
          "updated_at" = GREATEST("anonymous_visitors"."updated_at", EXCLUDED."updated_at")
        RETURNING "visitor_id", "first_seen_at"
      )
      INSERT INTO "anonymous_visitor_days" (
        "id",
        "visitor_id",
        "day",
        "is_new",
        "page_views",
        "created_at"
      )
      SELECT
        ${dayRowId},
        "visitor_id",
        ${todayDate}::date,
        (("first_seen_at" AT TIME ZONE 'Asia/Kolkata')::date = ${todayDate}::date),
        1,
        ${now}::timestamptz
      FROM upserted_visitor
      ON CONFLICT ("visitor_id", "day") DO UPDATE SET
        "page_views" = "anonymous_visitor_days"."page_views" + 1
    `;

    // Write-only endpoint: NEVER return visitor counts, totals, or raw visitor IDs
    const response = privateJson({ ok: true });
    if (shouldSetCookie) {
      response.cookies.set(buildVisitorCookieOptions(cookieValue, secure));
    }
    return response;
  } catch (err) {
    return handleApiError("POST /api/analytics/visitor", err);
  }
}
