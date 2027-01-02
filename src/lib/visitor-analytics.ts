import { z } from "zod";

export const VISITOR_COOKIE_NAME = "kovaipg_vid";
export const VISITOR_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 year
export const LIVE_WINDOW_SECONDS = 90;
export const HEARTBEAT_INTERVAL_MS = 35_000;
export const MIN_HEARTBEAT_UPDATE_SECONDS = 20;
export const ADMIN_POLL_INTERVAL_MS = 20_000;
export const ANALYTICS_TIMEZONE = "Asia/Kolkata";
export const MAX_PATH_LENGTH = 160;

const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const EXCLUDED_PATH_PREFIXES = [
  "/admin",
  "/api",
  "/_next",
  "/auth",
  "/brand",
  "/hero",
  "/sw.js",
  "/favicon",
  "/robots.txt",
  "/sitemap.xml",
];

const BOT_UA_RE =
  /(bot|crawler|spider|slurp|mediapartners|lighthouse|pagespeed|headlesschrome|puppeteer|playwright|phantomjs|curl\/|wget\/|python-requests|go-http-client|java\/|okhttp|axios\/|node-fetch|undici|uptime|pingdom|statuscake|monitor|bingpreview|facebookexternalhit|twitterbot|linkedinbot|embedly|slackbot|discordbot|telegrambot|vercel-screenshot|google-inspectiontool|ahrefs|semrush|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot)/i;

export const visitorPingSchema = z
  .object({
    path: z.string().trim().min(1).max(MAX_PATH_LENGTH),
    referrer: z.string().trim().max(500).optional(),
  })
  .strict();

export const visitorHeartbeatSchema = z
  .object({
    path: z.string().trim().min(1).max(MAX_PATH_LENGTH),
  })
  .strict();

export function isValidVisitorId(raw: string | undefined | null): raw is string {
  if (!raw || typeof raw !== "string") return false;
  return UUID_V4_RE.test(raw.trim());
}

export function isTrackablePublicPath(rawPath: string | null | undefined): boolean {
  if (!rawPath || typeof rawPath !== "string") return false;
  const clean = normalizeTrackedPath(rawPath);
  if (!clean) return false;
  return !EXCLUDED_PATH_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`)
  );
}

/**
 * Strips query strings, fragments, and duplicate/trailing slashes (except `/`).
 * Rejects non-relative paths, control characters, traversal, and oversized paths.
 */
export function normalizeTrackedPath(rawPath: string): string | null {
  if (!rawPath || typeof rawPath !== "string") return null;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (/[\0\r\n\\]/.test(trimmed)) return null;

  const base = trimmed.split("?")[0]?.split("#")[0] ?? "";
  if (!base || base.includes("..")) return null;
  const collapsed = base.replace(/\/{2,}/g, "/");
  const normalized = collapsed.length > 1 ? collapsed.replace(/\/+$/, "") : collapsed;
  if (normalized.length > MAX_PATH_LENGTH) return null;
  return normalized;
}

/**
 * Extracts only a privacy-safe lowercase hostname from an external HTTP(S) referrer.
 * Never retains paths, query parameters, search terms, or tokens.
 */
export function sanitizeReferrerHost(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host.length > 120 ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.endsWith("kovaipg.site")
    ) {
      return null;
    }
    return host;
  } catch {
    return null;
  }
}

export function isLikelyBot(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  return BOT_UA_RE.test(userAgent);
}

const kolkataDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: ANALYTICS_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const kolkataShortLabelFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});

/**
 * Formats an instant as `YYYY-MM-DD` in `Asia/Kolkata` timezone.
 */
export function getKolkataDateKey(date: Date = new Date()): string {
  return kolkataDateFormatter.format(date);
}

/**
 * Converts a `YYYY-MM-DD` calendar day key into a UTC-midnight `Date`
 * suitable for PostgreSQL `DATE` column comparisons.
 */
export function parseDateKeyToUtcDate(key: string): Date {
  return new Date(`${key}T00:00:00.000Z`);
}

function addDaysToKey(key: string, deltaDays: number): string {
  const dt = parseDateKeyToUtcDate(key);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

export interface KolkataCalendarRanges {
  todayKey: string;
  weekStartKey: string;
  monthStartKey: string;
  trendDayKeys: string[];
}

/**
 * Returns IST calendar boundaries using Monday as the start of the week.
 */
export function getKolkataCalendarRanges(now: Date = new Date()): KolkataCalendarRanges {
  const todayKey = getKolkataDateKey(now);
  const todayUtc = parseDateKeyToUtcDate(todayKey);
  const isoDayOffset = (todayUtc.getUTCDay() + 6) % 7; // Mon=0 ... Sun=6
  const weekStartKey = addDaysToKey(todayKey, -isoDayOffset);
  const monthStartKey = `${todayKey.slice(0, 7)}-01`;
  const trendDayKeys: string[] = [];
  for (let i = 6; i >= 0; i--) {
    trendDayKeys.push(addDaysToKey(todayKey, -i));
  }
  return { todayKey, weekStartKey, monthStartKey, trendDayKeys };
}

export function formatTrendDayLabel(dayKey: string): string {
  return kolkataShortLabelFormatter.format(parseDateKeyToUtcDate(dayKey));
}

export function formatActivityLabel(path: string): string {
  const clean = normalizeTrackedPath(path) ?? "/";
  if (clean === "/") return "Home";
  if (clean === "/explore") return "Explore";
  if (clean.startsWith("/property/")) return "Property page";
  if (clean.startsWith("/owners/")) return "Owner profile";
  if (clean === "/how-it-works") return "How It Works";
  if (clean === "/features") return "Features";
  if (clean === "/about") return "About Us";
  if (clean === "/contact") return "Contact";
  if (clean === "/help") return "Help";
  if (clean === "/privacy") return "Privacy Policy";
  if (clean === "/terms") return "Terms";
  if (clean === "/saved" || clean.startsWith("/student/saved")) return "Saved PGs";
  if (clean === "/enquiries" || clean.startsWith("/student/enquiries")) return "Enquiries";
  if (clean === "/login" || clean === "/register" || clean === "/owner/login" || clean === "/owner/register") {
    return "Account";
  }
  if (clean.startsWith("/owner")) return "Owner Portal";
  if (clean.startsWith("/student")) return "Student Portal";
  return "Marketplace page";
}

export function readCookieFromHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      const value = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

export function buildVisitorCookieOptions(visitorId: string, secure: boolean) {
  return {
    name: VISITOR_COOKIE_NAME,
    value: visitorId,
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: VISITOR_COOKIE_MAX_AGE_SECONDS,
  };
}
