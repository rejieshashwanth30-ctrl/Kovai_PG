import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { getPrismaErrorCode, handleApiError, privateJson, safeId } from "@/lib/api-error";
import {
  VISITOR_COOKIE_NAME,
  buildVisitorCookieOptions,
  getKolkataDateKey,
  isLikelyBot,
  isTrackablePublicPath,
  isValidVisitorId,
  normalizeTrackedPath,
  parseDateKeyToUtcDate,
  readCookieFromHeader,
  sanitizeReferrerHost,
  visitorPingSchema,
} from "@/lib/visitor-analytics";

function isSecureCookie(request: Request): boolean {
  return (
    process.env.NODE_ENV === "production" ||
    request.headers.get("x-forwarded-proto") === "https" ||
    request.url.startsWith("https://")
  );
}

function clearVisitorCookie(res: NextResponse, secure: boolean) {
  res.cookies.set({
    name: VISITOR_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 0,
  });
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
    const existingCookie = readCookieFromHeader(request.headers.get("cookie"), VISITOR_COOKIE_NAME);

    if (existingCookie !== null && !isValidVisitorId(existingCookie)) {
      const res = privateJson({ error: "Invalid visitor identifier." }, { status: 400 });
      clearVisitorCookie(res, secure);
      return res;
    }

    const shouldSetCookie = existingCookie === null;
    const visitorId = existingCookie ?? crypto.randomUUID();

    // Server timestamp only — never trust client timestamps
    const now = new Date();
    const todayKey = getKolkataDateKey(now);
    const todayDate = parseDateKeyToUtcDate(todayKey);

    const prisma = await getDb();
    const existing = await prisma.anonymousVisitor.findUnique({
      where: { visitorId },
      select: { id: true, firstSeenAt: true },
    });

    if (!existing) {
      try {
        await prisma.$transaction([
          prisma.anonymousVisitor.create({
            data: {
              id: safeId("av"),
              visitorId,
              firstSeenAt: now,
              lastSeenAt: now,
              firstPath: path,
              lastPath: path,
              firstReferrer: referrerHost,
              pageViews: 1,
            },
          }),
          prisma.anonymousVisitorDay.upsert({
            where: { visitorId_day: { visitorId, day: todayDate } },
            create: {
              id: safeId("avd"),
              visitorId,
              day: todayDate,
              isNew: true,
              pageViews: 1,
            },
            update: {
              pageViews: { increment: 1 },
            },
          }),
        ]);
      } catch (err) {
        // Handle concurrent initial requests from the same browser gracefully
        if (getPrismaErrorCode(err) !== "P2002") throw err;
        await prisma.anonymousVisitor.update({
          where: { visitorId },
          data: {
            lastSeenAt: now,
            lastPath: path,
            pageViews: { increment: 1 },
          },
        });
      }
    } else {
      const isNewToday = getKolkataDateKey(existing.firstSeenAt) === todayKey;
      await prisma.$transaction([
        prisma.anonymousVisitor.update({
          where: { visitorId },
          data: {
            lastSeenAt: now,
            lastPath: path,
            pageViews: { increment: 1 },
          },
        }),
        prisma.anonymousVisitorDay.upsert({
          where: { visitorId_day: { visitorId, day: todayDate } },
          create: {
            id: safeId("avd"),
            visitorId,
            day: todayDate,
            isNew: isNewToday,
            pageViews: 1,
          },
          update: {
            pageViews: { increment: 1 },
          },
        }),
      ]);
    }

    // Write-only endpoint: NEVER return visitor counts, totals, or raw visitor IDs
    const response = privateJson({ ok: true });
    if (shouldSetCookie) {
      response.cookies.set(buildVisitorCookieOptions(visitorId, secure));
    }
    return response;
  } catch (err) {
    return handleApiError("POST /api/analytics/visitor", err);
  }
}
