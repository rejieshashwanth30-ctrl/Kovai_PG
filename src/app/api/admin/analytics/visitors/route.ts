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
      liveNow,
      totalUniqueVisitors,
      todayUnique,
      newVisitorsToday,
      returningVisitorsToday,
      weekRows,
      monthRows,
      pageViewsAgg,
      trendRows,
      recentLiveRows,
    ] = await Promise.all([
      prisma.anonymousVisitor.count({
        where: { lastSeenAt: { gte: liveCutoff } },
      }),
      prisma.anonymousVisitor.count(),
      prisma.anonymousVisitorDay.count({
        where: { day: todayDate },
      }),
      prisma.anonymousVisitorDay.count({
        where: { day: todayDate, isNew: true },
      }),
      prisma.anonymousVisitorDay.count({
        where: { day: todayDate, isNew: false },
      }),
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
          "day",
          COUNT(*)::int AS visitors,
          COUNT(*) FILTER (WHERE "is_new" = true)::int AS new_visitors
        FROM "anonymous_visitor_days"
        WHERE "day" >= ${trendStartDate}::date
        GROUP BY "day"
        ORDER BY "day" ASC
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

    return privateJson({
      generatedAt: now.toISOString(),
      timezone: ANALYTICS_TIMEZONE,
      liveWindowSeconds: LIVE_WINDOW_SECONDS,
      heartbeatIntervalSeconds: Math.round(HEARTBEAT_INTERVAL_MS / 1000),
      liveNow,
      totalUniqueVisitors,
      today: todayUnique,
      thisWeek: Number(weekRows[0]?.count ?? 0),
      thisMonth: Number(monthRows[0]?.count ?? 0),
      newVisitorsToday,
      returningVisitorsToday,
      totalPageViews: Number(pageViewsAgg._sum.pageViews ?? 0),
      trend7d,
      liveActivity,
    });
  } catch (err) {
    return handleApiError("GET /api/admin/analytics/visitors", err);
  }
}
