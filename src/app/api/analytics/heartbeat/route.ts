import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson, safeId } from "@/lib/api-error";
import {
  MIN_HEARTBEAT_UPDATE_SECONDS,
  VISITOR_COOKIE_NAME,
  getKolkataDateKey,
  isLikelyBot,
  isTrackablePublicPath,
  normalizeTrackedPath,
  parseDateKeyToUtcDate,
  readCookieFromHeader,
  visitorHeartbeatSchema,
} from "@/lib/visitor-analytics";
import { parseAndVerifyVisitorCookie } from "@/lib/visitor-cookie";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "analytics:heartbeat", 30, 60_000);
  if (limited) return limited;

  if (isLikelyBot(request.headers.get("user-agent"))) {
    return privateJson({ ok: true, ignored: true });
  }

  try {
    const raw = await request.json();
    const parsed = visitorHeartbeatSchema.safeParse(raw);
    if (!parsed.success) {
      return privateJson({ error: "Invalid heartbeat payload." }, { status: 400 });
    }

    const path = normalizeTrackedPath(parsed.data.path);
    if (!path || !isTrackablePublicPath(path)) {
      return privateJson({ ok: true, ignored: true });
    }

    const rawCookie = readCookieFromHeader(request.headers.get("cookie"), VISITOR_COOKIE_NAME);
    const visitorId = parseAndVerifyVisitorCookie(rawCookie);
    if (!visitorId) {
      // Heartbeats never create new visitors and never fail loudly on missing/invalid cookies
      return privateJson({ ok: true, skipped: true });
    }

    // Server timestamp only; atomic conditional UPDATE enforces 20s minimum interval
    // and guarantees older concurrent requests never overwrite a newer last_seen_at.
    const now = new Date();
    const minCutoff = new Date(now.getTime() - MIN_HEARTBEAT_UPDATE_SECONDS * 1000);
    const todayDate = parseDateKeyToUtcDate(getKolkataDateKey(now));
    const dayRowId = safeId("avd");

    const prisma = await getDb();
    const updatedCount = await prisma.$executeRaw`
      WITH updated_visitor AS (
        UPDATE "anonymous_visitors"
        SET
          "last_seen_at" = GREATEST("last_seen_at", ${now}::timestamptz),
          "last_path" = ${path},
          "updated_at" = GREATEST("updated_at", ${now}::timestamptz)
        WHERE "visitor_id" = ${visitorId}
          AND "last_seen_at" < ${minCutoff}::timestamptz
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
        0,
        ${now}::timestamptz
      FROM updated_visitor
      ON CONFLICT ("visitor_id", "day") DO NOTHING
    `;

    return privateJson({ ok: true, updated: Number(updatedCount) > 0 });
  } catch (err) {
    return handleApiError("POST /api/analytics/heartbeat", err);
  }
}
