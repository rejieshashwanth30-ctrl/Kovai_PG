import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson, safeId } from "@/lib/api-error";
import {
  MIN_HEARTBEAT_UPDATE_SECONDS,
  VISITOR_COOKIE_NAME,
  getKolkataDateKey,
  isLikelyBot,
  isTrackablePublicPath,
  isValidVisitorId,
  normalizeTrackedPath,
  parseDateKeyToUtcDate,
  readCookieFromHeader,
  visitorHeartbeatSchema,
} from "@/lib/visitor-analytics";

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

    const visitorId = readCookieFromHeader(request.headers.get("cookie"), VISITOR_COOKIE_NAME);
    if (visitorId === null) {
      // Heartbeats never create new visitor records
      return privateJson({ ok: true, skipped: true });
    }
    if (!isValidVisitorId(visitorId)) {
      return privateJson({ error: "Invalid visitor identifier." }, { status: 400 });
    }

    // Server timestamp only; atomic DB throttle avoids unnecessary writes across serverless instances
    const now = new Date();
    const minCutoff = new Date(now.getTime() - MIN_HEARTBEAT_UPDATE_SECONDS * 1000);
    const todayDate = parseDateKeyToUtcDate(getKolkataDateKey(now));

    const prisma = await getDb();
    const updated = await prisma.anonymousVisitor.updateMany({
      where: {
        visitorId,
        lastSeenAt: { lt: minCutoff },
      },
      data: {
        lastSeenAt: now,
        lastPath: path,
      },
    });

    if (updated.count > 0) {
      // Ensure tabs remaining active past midnight IST appear in today's unique visitors
      await prisma.anonymousVisitorDay.upsert({
        where: { visitorId_day: { visitorId, day: todayDate } },
        create: {
          id: safeId("avd"),
          visitorId,
          day: todayDate,
          isNew: false,
          pageViews: 0,
        },
        update: {},
      });
    }

    return privateJson({ ok: true, updated: updated.count > 0 });
  } catch (err) {
    return handleApiError("POST /api/analytics/heartbeat", err);
  }
}
