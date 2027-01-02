import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson } from "@/lib/api-error";
import {
  ANALYTICS_TIMEZONE,
  HEARTBEAT_INTERVAL_MS,
  LIVE_WINDOW_SECONDS,
  formatActivityLabel,
  formatTrendDayLabel,
  getKolkataCalendarRanges,
  parseDateKeyToUtcDate,
} from "@/lib/visitor-analytics";

interface CountRow {
  count: number;
}

interface TodayBreakdownRow {
  today_total: number;
  new_today: number;
  returning_today: number;
}

interface TrendRow {
  day: Date;
  visitors: number;
  new_visitors: number;
}

export async function GET(request: Request) {
  const limited = checkRateLimit(request, "admin:analytics:visitors", 60, 60_000);
  if (limited) return limited;

  // Strictly Admin-only: Unauthenticated -> 401, Student -> 403, Owner -> 403
  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const now = new Date();
    const liveCutoff = new Date(now.getTime() - LIVE_WINDOW_SECONDS * 1000);
    const { todayKey, weekStartKey, monthStartKey, trendDayKeys } = getKolkataCalendarRanges(now);

    const todayDate = parseDateKeyToUtcDate(todayKey);
    const weekStartDate = parseDateKeyToUtcDate(weekStartKey);
    const monthStartDate = parseDateKeyToUtcDate(monthStartKey);
    const trendStartDate = parseDateKeyToUtcDate(trendDayKeys[0]);

    const [
      liveRows,
      totalUniqueVisitors,
      todayBreakdownRows,
      weekRows,
      monthRows,
      pageViewsAgg,
      trendRows,
      recentLiveRows,
    ] = await Promise.all([
      prisma.$queryRaw<CountRow[]>`
        SELECT COUNT(DISTINCT "visitor_id")::int AS count
        FROM "anonymous_visitors"
        WHERE "last_seen_at" >= ${liveCutoff}::timestamptz
      `,
      prisma.anonymousVisitor.count(),
      // Direct DB logic joining authoritative anonymous_visitors.first_seen_at in Asia/Kolkata
      prisma.$queryRaw<TodayBreakdownRow[]>`
        SELECT
          COUNT(DISTINCT d."visitor_id")::int AS today_total,
          COUNT(DISTINCT d."visitor_id") FILTER (
            WHERE (v."first_seen_at" AT TIME ZONE 'Asia/Kolkata')::date = ${todayDate}::date
          )::int AS new_today,
          COUNT(DISTINCT d."visitor_id") FILTER (
            WHERE (v."first_seen_at" AT TIME ZONE 'Asia/Kolkata')::date < ${todayDate}::date
          )::int AS returning_today
        FROM "anonymous_visitor_days" d
        INNER JOIN "anonymous_visitors" v ON v."visitor_id" = d."visitor_id"
        WHERE d."day" = ${todayDate}::date
      `,
      prisma.$queryRaw<CountRow[]>`
        SELECT COUNT(DISTINCT "visitor_id")::int AS count
        FROM "anonymous_visitor_days"
        WHERE "day" >= ${weekStartDate}::date
      `,
      prisma.$queryRaw<CountRow[]>`
        SELECT COUNT(DISTINCT "visitor_id")::int AS count
        FROM "anonymous_visitor_days"
        WHERE "day" >= ${monthStartDate}::date
      `,
      prisma.anonymousVisitor.aggregate({
        _sum: { pageViews: true },
      }),
      prisma.$queryRaw<TrendRow[]>`
        SELECT
          d."day",
          COUNT(DISTINCT d."visitor_id")::int AS visitors,
          COUNT(DISTINCT d."visitor_id") FILTER (
            WHERE (v."first_seen_at" AT TIME ZONE 'Asia/Kolkata')::date = d."day"
          )::int AS new_visitors
        FROM "anonymous_visitor_days" d
        INNER JOIN "anonymous_visitors" v ON v."visitor_id" = d."visitor_id"
        WHERE d."day" >= ${trendStartDate}::date
        GROUP BY d."day"
        ORDER BY d."day" ASC
      `,
      prisma.anonymousVisitor.findMany({
        where: { lastSeenAt: { gte: liveCutoff } },
        select: { lastPath: true, lastSeenAt: true },
        orderBy: { lastSeenAt: "desc" },
        take: 10,
      }),
    ]);

    const trendMap = new Map<string, { visitors: number; newVisitors: number }>();
    for (const row of trendRows) {
      const key =
        row.day instanceof Date
          ? row.day.toISOString().slice(0, 10)
          : String(row.day).slice(0, 10);
      trendMap.set(key, {
        visitors: Number(row.visitors) || 0,
        newVisitors: Number(row.new_visitors) || 0,
      });
    }

    const trend7d = trendDayKeys.map((dayKey) => {
      const entry = trendMap.get(dayKey);
      return {
        date: dayKey,
        label: formatTrendDayLabel(dayKey),
        visitors: entry?.visitors ?? 0,
        newVisitors: entry?.newVisitors ?? 0,
      };
    });

    // Privacy-safe live activity: never returns database IDs, visitor IDs, IPs, or full URLs
    const liveActivity = recentLiveRows.map((row) => ({
      page: formatActivityLabel(row.lastPath),
      secondsAgo: Math.max(0, Math.round((now.getTime() - row.lastSeenAt.getTime()) / 1000)),
    }));

    const breakdown = todayBreakdownRows[0];

    return privateJson({
      generatedAt: now.toISOString(),
      timezone: ANALYTICS_TIMEZONE,
      liveWindowSeconds: LIVE_WINDOW_SECONDS,
      heartbeatIntervalSeconds: Math.round(HEARTBEAT_INTERVAL_MS / 1000),
      liveNow: Number(liveRows[0]?.count ?? 0),
      totalUniqueVisitors,
      today: Number(breakdown?.today_total ?? 0),
      thisWeek: Number(weekRows[0]?.count ?? 0),
      thisMonth: Number(monthRows[0]?.count ?? 0),
      newVisitorsToday: Number(breakdown?.new_today ?? 0),
      returningVisitorsToday: Number(breakdown?.returning_today ?? 0),
      totalPageViews: Number(pageViewsAgg._sum.pageViews ?? 0),
      trend7d,
      liveActivity,
    });
  } catch (err) {
    return handleApiError("GET /api/admin/analytics/visitors", err);
  }
}
