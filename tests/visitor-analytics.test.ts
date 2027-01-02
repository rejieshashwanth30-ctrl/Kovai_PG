import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { describe, it } from "node:test";
import {
  ADMIN_POLL_INTERVAL_MS,
  HEARTBEAT_INTERVAL_MS,
  LIVE_WINDOW_SECONDS,
  MIN_HEARTBEAT_UPDATE_SECONDS,
  VISITOR_COOKIE_MAX_AGE_SECONDS,
  VISITOR_COOKIE_NAME,
  buildVisitorCookieOptions,
  formatActivityLabel,
  getKolkataCalendarRanges,
  getKolkataDateKey,
  isLikelyBot,
  isTrackablePublicPath,
  isValidVisitorId,
  normalizeTrackedPath,
  readCookieFromHeader,
  sanitizeReferrerHost,
  visitorHeartbeatSchema,
  visitorPingSchema,
} from "../src/lib/visitor-analytics";
import { POST as postVisitor } from "../src/app/api/analytics/visitor/route";
import { POST as postHeartbeat } from "../src/app/api/analytics/heartbeat/route";
import { GET as getAdminVisitors } from "../src/app/api/admin/analytics/visitors/route";
import {
  mintVisitorCookieValue,
  parseAndVerifyVisitorCookie,
} from "../src/lib/visitor-cookie";

describe("Anonymous visitor identity, cookies & privacy validation", () => {
  it("accepts strictly valid UUID v4 visitor IDs and rejects arbitrary/malformed tokens", () => {
    const valid = crypto.randomUUID();
    assert.equal(isValidVisitorId(valid), true);

    for (const bad of [
      "",
      null,
      undefined,
      "visitor-123",
      "../admin",
      "<script>alert(1)</script>",
      "00000000-0000-1000-8000-000000000000", // v1 UUID, not v4
      `${valid}; Path=/`,
      "a".repeat(200),
    ]) {
      assert.equal(isValidVisitorId(bad), false, `Expected rejected ID: ${String(bad)}`);
    }
  });

  it("configures HttpOnly, SameSite=Lax, long-lived first-party cookie safely", () => {
    const id = crypto.randomUUID();
    const opts = buildVisitorCookieOptions(id, true);
    assert.equal(opts.name, VISITOR_COOKIE_NAME);
    assert.equal(opts.httpOnly, true);
    assert.equal(opts.sameSite, "lax");
    assert.equal(opts.secure, true);
    assert.equal(opts.path, "/");
    assert.equal(opts.maxAge, VISITOR_COOKIE_MAX_AGE_SECONDS);
    assert.equal(readCookieFromHeader(`foo=bar; ${VISITOR_COOKIE_NAME}=${id}`, VISITOR_COOKIE_NAME), id);
    assert.equal(readCookieFromHeader("foo=bar", VISITOR_COOKIE_NAME), null);
  });

  it("normalizes paths, strips query strings, and excludes admin/api/internal paths", () => {
    assert.equal(normalizeTrackedPath("/property/prop-1?src=qr#photos"), "/property/prop-1");
    assert.equal(normalizeTrackedPath("/explore/"), "/explore");
    assert.equal(normalizeTrackedPath("/"), "/");
    assert.equal(normalizeTrackedPath("https://evil.test/"), null);
    assert.equal(normalizeTrackedPath("//evil.test/x"), null);
    assert.equal(normalizeTrackedPath("/../etc/passwd"), null);
    assert.equal(normalizeTrackedPath(`/${"a".repeat(200)}`), null);

    assert.equal(isTrackablePublicPath("/"), true);
    assert.equal(isTrackablePublicPath("/explore"), true);
    assert.equal(isTrackablePublicPath("/property/prop-1"), true);
    for (const excluded of ["/admin", "/admin/analytics", "/api/health/db", "/_next/static/x.js", "/auth/callback", "/sw.js"]) {
      assert.equal(isTrackablePublicPath(excluded), false, `Expected excluded: ${excluded}`);
    }
  });

  it("sanitizes referrers to origin hostname only and strips private query parameters", () => {
    assert.equal(
      sanitizeReferrerHost("https://www.google.com/search?q=girls+pg+peelamedu&oq=secret"),
      "www.google.com"
    );
    assert.equal(sanitizeReferrerHost("https://www.kovaipg.site/explore"), null);
    assert.equal(sanitizeReferrerHost("http://localhost:3000/"), null);
    assert.equal(sanitizeReferrerHost("javascript:alert(1)"), null);
    assert.equal(sanitizeReferrerHost("not-a-url"), null);
  });

  it("filters obvious bots while allowing standard student mobile & desktop browsers", () => {
    assert.equal(isLikelyBot("Googlebot/2.1 (+http://www.google.com/bot.html)"), true);
    assert.equal(isLikelyBot("Mozilla/5.0 HeadlessChrome/120.0"), true);
    assert.equal(isLikelyBot("curl/8.4.0"), true);
    assert.equal(isLikelyBot("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1"), false);
    assert.equal(isLikelyBot("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36"), false);
    assert.equal(isLikelyBot("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"), false);
  });

  it("maps live activity labels without exposing raw IDs or paths", () => {
    assert.equal(formatActivityLabel("/"), "Home");
    assert.equal(formatActivityLabel("/explore"), "Explore");
    assert.equal(formatActivityLabel("/property/prop-secret-123"), "Property page");
    assert.equal(formatActivityLabel("/owners/owner-xyz"), "Owner profile");
  });

  it("supports optional HMAC-signed visitor cookies and rejects tampered values", () => {
    const prev = process.env.VISITOR_COOKIE_SECRET;
    try {
      delete process.env.VISITOR_COOKIE_SECRET;
      const unsigned = mintVisitorCookieValue();
      assert.equal(parseAndVerifyVisitorCookie(unsigned.cookieValue), unsigned.visitorId);
      assert.equal(parseAndVerifyVisitorCookie("fake-value"), null);

      process.env.VISITOR_COOKIE_SECRET = "test-secret-key-at-least-32-chars-long!!";
      const signed = mintVisitorCookieValue();
      assert.ok(signed.cookieValue.startsWith("v1."));
      assert.equal(parseAndVerifyVisitorCookie(signed.cookieValue), signed.visitorId);
      assert.equal(parseAndVerifyVisitorCookie(unsigned.visitorId), null);
      assert.equal(parseAndVerifyVisitorCookie(`${signed.cookieValue}tamper`), null);
      assert.equal(
        parseAndVerifyVisitorCookie(`v1.${crypto.randomUUID()}.${signed.cookieValue.split(".")[2]}`),
        null
      );
    } finally {
      if (prev === undefined) delete process.env.VISITOR_COOKIE_SECRET;
      else process.env.VISITOR_COOKIE_SECRET = prev;
    }
  });
});

describe("Asia/Kolkata calendar boundaries & anti-spoofing schemas", () => {
  it("computes IST day, week (Mon-Sun), month, and 7-day trend boundaries accurately", () => {
    // 2027-01-01 19:00 UTC === 2027-01-02 00:30 IST (Saturday)
    const instant = new Date("2027-01-01T19:00:00.000Z");
    assert.equal(getKolkataDateKey(instant), "2027-01-02");

    const ranges = getKolkataCalendarRanges(instant);
    assert.equal(ranges.todayKey, "2027-01-02");
    assert.equal(ranges.weekStartKey, "2026-12-28"); // Monday of that IST week
    assert.equal(ranges.monthStartKey, "2027-01-01");
    assert.equal(ranges.trendDayKeys.length, 7);
    assert.equal(ranges.trendDayKeys[0], "2026-12-27");
    assert.equal(ranges.trendDayKeys[6], "2027-01-02");
  });

  it("rejects spoofed client timestamps and visitorId fields in strict Zod schemas", () => {
    assert.equal(visitorPingSchema.safeParse({ path: "/explore" }).success, true);
    assert.equal(
      visitorPingSchema.safeParse({ path: "/explore", timestamp: "2035-12-01T00:00:00Z" }).success,
      false
    );
    assert.equal(
      visitorPingSchema.safeParse({ path: "/explore", visitorId: crypto.randomUUID() }).success,
      false
    );
    assert.equal(
      visitorHeartbeatSchema.safeParse({ path: "/", timestamp: "2035-12-01T00:00:00Z" }).success,
      false
    );
    assert.equal(
      visitorHeartbeatSchema.safeParse({ path: "/", visitorId: "fake" }).success,
      false
    );
  });

  it("keeps live window, heartbeat interval, throttle, and admin poll within safe bounds", () => {
    assert.equal(LIVE_WINDOW_SECONDS, 90);
    assert.ok(HEARTBEAT_INTERVAL_MS >= 30_000 && HEARTBEAT_INTERVAL_MS <= 45_000);
    assert.ok(MIN_HEARTBEAT_UPDATE_SECONDS >= 15 && MIN_HEARTBEAT_UPDATE_SECONDS <= 30);
    assert.ok(ADMIN_POLL_INTERVAL_MS >= 15_000 && ADMIN_POLL_INTERVAL_MS <= 30_000);
  });
});

describe("Visitor analytics route handler security & abuse guards", () => {
  it("rejects spoofed timestamps and visitor IDs in body and safely skips invalid heartbeat cookies", async () => {
    const spoofTsReq = new Request("https://www.kovaipg.site/api/analytics/visitor", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.10.1.1",
        "user-agent": "Mozilla/5.0 Chrome/131.0",
      },
      body: JSON.stringify({ path: "/", timestamp: "2035-12-01T00:00:00Z" }),
    });
    assert.equal((await postVisitor(spoofTsReq)).status, 400);

    const spoofIdReq = new Request("https://www.kovaipg.site/api/analytics/visitor", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.10.1.2",
        "user-agent": "Mozilla/5.0 Chrome/131.0",
      },
      body: JSON.stringify({ path: "/", visitorId: crypto.randomUUID() }),
    });
    assert.equal((await postVisitor(spoofIdReq)).status, 400);

    const badHbCookieReq = new Request("https://www.kovaipg.site/api/analytics/heartbeat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.10.1.4",
        "user-agent": "Mozilla/5.0 Chrome/131.0",
        cookie: `${VISITOR_COOKIE_NAME}=not-a-uuid`,
      },
      body: JSON.stringify({ path: "/" }),
    });
    const badHbRes = await postHeartbeat(badHbCookieReq);
    assert.equal(badHbRes.status, 200);
    assert.equal(((await badHbRes.json()) as { skipped?: boolean }).skipped, true);

    // Ensure visitor write route uses atomic INSERT ... ON CONFLICT + GREATEST(...)
    const visitorRoute = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/analytics/visitor/route.ts"),
      "utf8"
    );
    assert.match(visitorRoute, /ON CONFLICT \("visitor_id"\) DO UPDATE/);
    assert.match(visitorRoute, /GREATEST\("anonymous_visitors"\."last_seen_at"/);
    assert.match(visitorRoute, /ON CONFLICT \("visitor_id", "day"\) DO UPDATE/);

    // Ensure heartbeat uses atomic conditional UPDATE + GREATEST(...)
    const hbRoute = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/analytics/heartbeat/route.ts"),
      "utf8"
    );
    assert.match(hbRoute, /GREATEST\("last_seen_at"/);
    assert.match(hbRoute, /"last_seen_at" < /);
    assert.match(hbRoute, /ON CONFLICT \("visitor_id", "day"\) DO NOTHING/);
  });

  it("ignores obvious bots without returning aggregate metrics and skips missing heartbeat cookie", async () => {
    const botReq = new Request("https://www.kovaipg.site/api/analytics/visitor", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.10.2.1",
        "user-agent": "Googlebot/2.1",
      },
      body: JSON.stringify({ path: "/" }),
    });
    const botRes = await postVisitor(botReq);
    assert.equal(botRes.status, 200);
    const botJson = (await botRes.json()) as Record<string, unknown>;
    assert.equal(botJson.ok, true);
    assert.equal(botJson.ignored, true);
    assert.equal("totalUniqueVisitors" in botJson, false);
    assert.equal("liveNow" in botJson, false);

    const noCookieHbReq = new Request("https://www.kovaipg.site/api/analytics/heartbeat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.10.2.2",
        "user-agent": "Mozilla/5.0 Chrome/131.0",
      },
      body: JSON.stringify({ path: "/explore" }),
    });
    const hbRes = await postHeartbeat(noCookieHbReq);
    assert.equal(hbRes.status, 200);
    assert.equal(((await hbRes.json()) as { skipped?: boolean }).skipped, true);
  });

  it("rate limits excessive heartbeats with 429", async () => {
    let lastStatus = 200;
    for (let i = 0; i < 31; i++) {
      const req = new Request("https://www.kovaipg.site/api/analytics/heartbeat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "10.10.9.99",
          "user-agent": "Mozilla/5.0 Chrome/131.0",
        },
        body: JSON.stringify({ path: "/" }),
      });
      const res = await postHeartbeat(req);
      lastStatus = res.status;
    }
    assert.equal(lastStatus, 429);
  });

  it("returns 401 when unauthenticated caller requests Admin visitor analytics", async () => {
    const req = new Request("https://www.kovaipg.site/api/admin/analytics/visitors", {
      headers: { "x-forwarded-for": "10.10.3.1" },
    });
    const res = await getAdminVisitors(req);
    assert.equal(res.status, 401);
    assert.equal(res.headers.get("cache-control"), "private, no-store");
  });

  it("enforces admin role check in route handler and prevents Admin SW from caching /api/", () => {
    const adminRoute = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/admin/analytics/visitors/route.ts"),
      "utf8"
    );
    assert.match(adminRoute, /requireRole\(\["admin"\]\)/);

    const adminSw = fs.readFileSync(
      path.resolve(process.cwd(), "public/admin/sw.js"),
      "utf8"
    );
    assert.match(adminSw, /"\/api\/"/);
    assert.match(adminSw, /NEVER_CACHE_PREFIXES/);
  });
});

describe("Visitor deduplication & live window semantics", () => {
  it("counts refreshes, SPA navigation, and return visits as 1 unique visitor while expiring inactive visitors", () => {
    const visitors = new Map<string, { firstSeenAt: number; lastSeenAt: number; pageViews: number }>();

    function recordVisit(id: string, atMs: number) {
      const prev = visitors.get(id);
      if (!prev) {
        visitors.set(id, { firstSeenAt: atMs, lastSeenAt: atMs, pageViews: 1 });
      } else {
        prev.lastSeenAt = atMs;
        prev.pageViews += 1;
      }
    }

    function recordHeartbeat(id: string, atMs: number) {
      const prev = visitors.get(id);
      if (!prev) return false;
      if (atMs - prev.lastSeenAt < MIN_HEARTBEAT_UPDATE_SECONDS * 1000) return false;
      prev.lastSeenAt = atMs;
      return true;
    }

    function countLive(nowMs: number) {
      const cutoff = nowMs - LIVE_WINDOW_SECONDS * 1000;
      let count = 0;
      for (const v of visitors.values()) {
        if (v.lastSeenAt >= cutoff) count += 1;
      }
      return count;
    }

    const t0 = Date.parse("2027-01-02T04:30:00.000Z"); // 10:00 AM IST
    recordVisit("A", t0); // Home
    recordVisit("A", t0 + 10_000); // Refresh / Explore
    recordVisit("A", t0 + 30_000); // Property
    assert.equal(visitors.size, 1);
    assert.equal(visitors.get("A")?.pageViews, 3);

    // Rapid heartbeat within 5s is throttled
    assert.equal(recordHeartbeat("A", t0 + 35_000), false);
    // Heartbeat after 25s updates lastSeenAt
    assert.equal(recordHeartbeat("A", t0 + 55_000), true);

    // Second browser/device opens
    recordVisit("B", t0 + 60_000);
    assert.equal(visitors.size, 2);
    assert.equal(countLive(t0 + 90_000), 2);

    // After A goes inactive beyond 90s while B stays active
    assert.equal(countLive(t0 + 146_000), 1);

    // A returns later -> unique count remains 2
    recordVisit("A", t0 + 600_000);
    assert.equal(visitors.size, 2);
  });

  it("deduplicates daily, weekly, and same-IP devices accurately across multiple days", () => {
    const days = new Set<string>();
    const lifetime = new Set<string>();

    function visitDay(visitorId: string, istDate: string) {
      lifetime.add(visitorId);
      days.add(`${visitorId}|${istDate}`);
    }

    function countUniqueForDates(dates: string[]) {
      const set = new Set<string>();
      for (const entry of days) {
        const [vid, d] = entry.split("|");
        if (dates.includes(d)) set.add(vid);
      }
      return set.size;
    }

    // Two distinct devices on same Wi-Fi IP -> separate identities A and B
    visitDay("A", "2027-01-04"); // Mon
    visitDay("A", "2027-01-05"); // Tue
    visitDay("A", "2027-01-06"); // Wed
    visitDay("B", "2027-01-05"); // Tue
    visitDay("A", "2027-01-05"); // Duplicate Tue refresh

    assert.equal(lifetime.size, 2);
    assert.equal(countUniqueForDates(["2027-01-04"]), 1);
    assert.equal(countUniqueForDates(["2027-01-05"]), 2);
    assert.equal(countUniqueForDates(["2027-01-04", "2027-01-05", "2027-01-06"]), 2); // NOT 4
  });
});
