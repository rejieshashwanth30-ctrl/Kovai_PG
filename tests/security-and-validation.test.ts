import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  isAllowedPropertyImageUrl,
  isOwnedPropertyImageUrl,
  propertyCreateSchema,
  propertyPatchSchema,
  reviewCreateSchema,
} from "../src/lib/validation";
import { mapOwnerFromDb, toPublicProperty } from "../src/lib/prisma-mappers";
import type { Property } from "../src/types/domain";
import { getSiteUrl } from "../src/lib/site-url";
import { sanitizePostAuthPath } from "../src/lib/auth-errors";
import { escapeHtml, safeRedirectPath, sanitizeImageUrl } from "../src/lib/security";
import { bucketAnalyticsEvents } from "../src/lib/analytics-buckets";
import { getPrismaErrorCode, handleApiError, safeId } from "../src/lib/api-error";
import { buildGoogleMapsDirectionsUrl } from "../src/lib/location-links";

describe("SEO site URL normalization (AUD-005)", () => {
  it("defaults to https://www.kovaipg.site and strips trailing slashes so sitemap URLs never contain double slashes", () => {
    const prev = process.env.NEXT_PUBLIC_SITE_URL;
    try {
      delete process.env.NEXT_PUBLIC_SITE_URL;
      assert.equal(getSiteUrl(), "https://www.kovaipg.site");

      process.env.NEXT_PUBLIC_SITE_URL = "https://www.kovaipg.site///";
      assert.equal(getSiteUrl(), "https://www.kovaipg.site");
      assert.equal(`${getSiteUrl()}/explore`, "https://www.kovaipg.site/explore");

      process.env.NEXT_PUBLIC_SITE_URL = "https://kovaipg.vercel.app///";
      assert.equal(getSiteUrl(), "https://kovaipg.vercel.app");
      assert.equal(`${getSiteUrl()}/explore`, "https://kovaipg.vercel.app/explore");

      process.env.NEXT_PUBLIC_SITE_URL = "https://kovaipg.in/";
      assert.equal(getSiteUrl(), "https://kovaipg.in");
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
      else process.env.NEXT_PUBLIC_SITE_URL = prev;
    }
  });
});

describe("Property image URL restriction (AUD-015)", () => {
  it("allows Supabase property-images bucket URLs and relative paths", () => {
    const prev = process.env.NEXT_PUBLIC_SUPABASE_URL;
    try {
      process.env.NEXT_PUBLIC_SUPABASE_URL = "https://zbtbbqzjqcdjdqmthxql.supabase.co";
      assert.equal(
        isAllowedPropertyImageUrl(
          "https://zbtbbqzjqcdjdqmthxql.supabase.co/storage/v1/object/public/property-images/owner-1/abc.webp"
        ),
        true
      );
      assert.equal(isAllowedPropertyImageUrl("/brand/kovaipg-logo.png"), true);
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      else process.env.NEXT_PUBLIC_SUPABASE_URL = prev;
    }
  });

  it("rejects javascript:, data:, http://, protocol-relative, and arbitrary external hosts", () => {
    const prev = process.env.NEXT_PUBLIC_SUPABASE_URL;
    try {
      process.env.NEXT_PUBLIC_SUPABASE_URL = "https://zbtbbqzjqcdjdqmthxql.supabase.co";
      assert.equal(isAllowedPropertyImageUrl("javascript:alert(1)"), false);
      assert.equal(isAllowedPropertyImageUrl("data:image/png;base64,abc"), false);
      assert.equal(isAllowedPropertyImageUrl("http://zbtbbqzjqcdjdqmthxql.supabase.co/storage/v1/object/public/property-images/a.png"), false);
      assert.equal(isAllowedPropertyImageUrl("//evil.example/a.png"), false);
      assert.equal(isAllowedPropertyImageUrl("https://evil.example/tracker.png"), false);
      assert.equal(isAllowedPropertyImageUrl("https://otherproject.supabase.co/storage/v1/object/public/property-images/a.png"), false);
      assert.equal(isAllowedPropertyImageUrl("https://zbtbbqzjqcdjdqmthxql.supabase.co/storage/v1/object/public/other-bucket/a.png"), false);
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      else process.env.NEXT_PUBLIC_SUPABASE_URL = prev;
    }
  });
});

describe("Property validation & room updates (AUD-011, AUD-015)", () => {
  it("accepts valid roomUpdates and rejects negative/overflow beds", () => {
    assert.equal(
      propertyPatchSchema.safeParse({
        roomUpdates: [{ roomId: "r-1", availableBeds: 2 }],
      }).success,
      true
    );
    assert.equal(
      propertyPatchSchema.safeParse({
        roomUpdates: [{ roomId: "r-1", availableBeds: -1 }],
      }).success,
      false
    );
  });

  it("validates location coordinates on edit-property PATCH payloads", () => {
    const validLoc = {
      address: "15 Avinashi Road, near PSG",
      area: "Peelamedu",
      city: "Coimbatore",
      state: "Tamil Nadu",
      pincode: "641004",
      coordinates: { lat: 11.024, lng: 77.003 },
    };
    assert.equal(propertyPatchSchema.safeParse({ location: validLoc }).success, true);
    assert.equal(
      propertyPatchSchema.safeParse({
        location: { ...validLoc, coordinates: { lat: 13.08, lng: 80.27 } },
      }).success,
      false
    );
    assert.equal(
      propertyPatchSchema.safeParse({
        location: { ...validLoc, coordinates: { lat: "bad", lng: 77.003 } },
      }).success,
      false
    );
  });

  it("rejects availableBeds > totalBeds on creation and enforces Coimbatore bounds", () => {
    const base = {
      name: "Test Hostel",
      type: "PG",
      gender: "Boys",
      description: "Clean accommodation near campus",
      location: {
        address: "12 Avinashi Road",
        area: "Peelamedu",
        city: "Coimbatore",
        state: "Tamil Nadu",
        pincode: "641004",
        coordinates: { lat: 11.02, lng: 77.0 },
      },
      rooms: [
        {
          label: "2 Sharing",
          sharing: 2,
          monthlyRent: 6500,
          deposit: 10000,
          totalBeds: 4,
          availableBeds: 2,
          attachedBathroom: true,
          ac: false,
        },
      ],
      facilities: ["wifi"],
      languagesSpoken: ["TAMIL", "ENGLISH"],
      images: [],
    };

    assert.equal(propertyCreateSchema.safeParse(base).success, true);
    assert.equal(
      propertyCreateSchema.safeParse({
        ...base,
        rooms: [{ ...base.rooms[0], availableBeds: 5 }],
      }).success,
      false
    );
    assert.equal(
      propertyCreateSchema.safeParse({
        ...base,
        location: { ...base.location, coordinates: { lat: 13.08, lng: 80.27 } },
      }).success,
      false
    );
    assert.equal(
      propertyCreateSchema.safeParse({
        ...base,
        images: [{ url: "https://tracker.evil/img.png", alt: "Tracker", category: "room" }],
      }).success,
      false
    );
  });
});

describe("Auth redirect & RBAC path protection (AUD-024)", () => {
  it("blocks open redirects, auth bounce loops, and cross-role portal targets", () => {
    assert.equal(sanitizePostAuthPath("//evil.com", "student"), "/");
    assert.equal(sanitizePostAuthPath("\\evil", "owner"), "/");
    assert.equal(sanitizePostAuthPath("/admin/verification", "owner"), "/");
    assert.equal(sanitizePostAuthPath("/owner/dashboard", "student"), "/");
    assert.equal(sanitizePostAuthPath("/student/saved", "owner"), "/");
    assert.equal(sanitizePostAuthPath("/login", "student"), "/");
    assert.equal(sanitizePostAuthPath("/admin", "admin"), "/admin");
    assert.equal(sanitizePostAuthPath("/owner/properties/new", "owner"), "/owner/properties/new");
    assert.equal(sanitizePostAuthPath("/saved", "owner"), "/saved");
  });

  it("safeRedirectPath rejects external/protocol-relative URLs", () => {
    assert.equal(safeRedirectPath("https://evil.com", "/"), "/");
    assert.equal(safeRedirectPath("//evil.com", "/"), "/");
    assert.equal(safeRedirectPath("/explore?area=Peelamedu", "/"), "/explore?area=Peelamedu");
  });
});

describe("XSS & error helpers (AUD-022)", () => {
  it("escapes HTML and blocks unsafe image URLs in map popups", () => {
    assert.equal(escapeHtml(`<script>"'&`), "&lt;script&gt;&quot;&#39;&amp;");
    assert.equal(sanitizeImageUrl("javascript:alert(1)"), "");
    assert.equal(sanitizeImageUrl("https://example.com/a.jpg"), "https://example.com/a.jpg");
  });

  it("generates collision-resistant UUID IDs and extracts Prisma codes safely", () => {
    const a = safeId("notif");
    const b = safeId("notif");
    assert.notEqual(a, b);
    assert.ok(a.startsWith("notif-"));
    assert.equal(getPrismaErrorCode({ code: "P2002" }), "P2002");
    assert.equal(getPrismaErrorCode(new Error("boom")), null);
  });

  it("maps malformed JSON SyntaxError to 400 with private, no-store header", async () => {
    const res = handleApiError("TEST", new SyntaxError("Unexpected token"));
    assert.equal(res.status, 400);
    assert.equal(res.headers.get("cache-control"), "private, no-store");
    const body = (await res.json()) as { error?: string };
    assert.equal(body.error, "Invalid JSON request body.");
  });
});

describe("Analytics bucketing across ranges (AUD-026)", () => {
  it("does not truncate >14 distinct dates on 30d, 90d, or all", () => {
    const events: Array<{ type: string; createdAt: Date }> = [];
    for (let i = 0; i < 20; i++) {
      const d = new Date(Date.UTC(2026, 10, 1 + i, 12, 0, 0));
      events.push({ type: "PROPERTY_VIEW", createdAt: d });
    }
    const daily = bucketAnalyticsEvents(events, "30d");
    assert.equal(daily.length, 20);

    const multiMonth = [
      { type: "PROPERTY_VIEW", createdAt: new Date("2026-01-10T12:00:00Z") },
      { type: "ENQUIRY_SENT", createdAt: new Date("2026-01-20T12:00:00Z") },
      { type: "PROPERTY_VIEW", createdAt: new Date("2026-06-15T12:00:00Z") },
    ];
    const monthly = bucketAnalyticsEvents(multiMonth, "all");
    assert.equal(monthly.length, 2);
    assert.equal(monthly[0].views, 1);
    assert.equal(monthly[0].enquiries, 1);
    assert.equal(monthly[1].views, 1);
  });
});

describe("Google Maps directions link builder", () => {
  it("builds valid Google Maps directions URL using only property coordinates", () => {
    const urlA = buildGoogleMapsDirectionsUrl({ lat: 11.0282, lng: 77.0029 });
    const urlB = buildGoogleMapsDirectionsUrl({ lat: 11.0168, lng: 76.9558 });
    assert.equal(urlA, "https://www.google.com/maps/dir/?api=1&destination=11.0282,77.0029");
    assert.equal(urlB, "https://www.google.com/maps/dir/?api=1&destination=11.0168,76.9558");
    assert.notEqual(urlA, urlB);
    assert.equal(new URL(urlA!).searchParams.size, 2); // api + destination only
  });

  it("returns null for missing, NaN, (0,0), or out-of-range coordinates", () => {
    assert.equal(buildGoogleMapsDirectionsUrl(null), null);
    assert.equal(buildGoogleMapsDirectionsUrl(undefined), null);
    assert.equal(buildGoogleMapsDirectionsUrl({ lat: undefined, lng: 77.0 }), null);
    assert.equal(buildGoogleMapsDirectionsUrl({ lat: Number.NaN, lng: 77.0 }), null);
    assert.equal(buildGoogleMapsDirectionsUrl({ lat: 0, lng: 0 }), null);
    assert.equal(buildGoogleMapsDirectionsUrl({ lat: 95, lng: 77.0 }), null);
    assert.equal(buildGoogleMapsDirectionsUrl({ lat: 11.0, lng: 200 }), null);
    assert.equal(buildGoogleMapsDirectionsUrl({ lat: "11.0", lng: "77.0" }), null);
  });
});

describe("Final pre-launch security hardening", () => {
  it("blocks cross-owner Supabase Storage image linking and path traversal", () => {
    const prev = process.env.NEXT_PUBLIC_SUPABASE_URL;
    try {
      process.env.NEXT_PUBLIC_SUPABASE_URL = "https://zbtbbqzjqcdjdqmthxql.supabase.co";
      const ownUrl =
        "https://zbtbbqzjqcdjdqmthxql.supabase.co/storage/v1/object/public/property-images/owner-a/photo.webp";
      const otherUrl =
        "https://zbtbbqzjqcdjdqmthxql.supabase.co/storage/v1/object/public/property-images/owner-b/photo.webp";
      const traversalUrl =
        "https://zbtbbqzjqcdjdqmthxql.supabase.co/storage/v1/object/public/property-images/owner-a/%2e%2e/owner-b/photo.webp";
      const backslashUrl =
        "https://zbtbbqzjqcdjdqmthxql.supabase.co/storage/v1/object/public/property-images/owner-a\\..\\owner-b/photo.webp";

      assert.equal(isOwnedPropertyImageUrl(ownUrl, "owner-a"), true);
      assert.equal(isOwnedPropertyImageUrl(otherUrl, "owner-a"), false);
      assert.equal(isOwnedPropertyImageUrl(traversalUrl, "owner-a"), false);
      assert.equal(isOwnedPropertyImageUrl(backslashUrl, "owner-a"), false);
      assert.equal(isOwnedPropertyImageUrl("/storage/v1/object/public/property-images/owner-b/x.webp", "owner-a"), false);
      assert.equal(isOwnedPropertyImageUrl("/brand/kovaipg-logo.png", "owner-a"), true);
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      else process.env.NEXT_PUBLIC_SUPABASE_URL = prev;
    }
  });

  it("strips private analytics counters and moderation notes in toPublicProperty()", () => {
    const sample = {
      id: "prop-1",
      verificationNote: "Internal reviewer note",
      viewsCount: 420,
      savesCount: 35,
      enquiriesCount: 12,
      contactClicksCount: 9,
      whatsappClicksCount: 6,
      phoneClicksCount: 3,
      directionsClicksCount: 14,
    } as Property;

    const pub = toPublicProperty(sample);
    assert.equal(pub.verificationNote, undefined);
    assert.equal(pub.viewsCount, 0);
    assert.equal(pub.savesCount, 0);
    assert.equal(pub.enquiriesCount, 0);
    assert.equal(pub.contactClicksCount, 0);
    assert.equal(pub.whatsappClicksCount, 0);
    assert.equal(pub.phoneClicksCount, 0);
    assert.equal(pub.directionsClicksCount, 0);
  });

  it("never exposes raw whatsappRef in mapOwnerFromDb()", () => {
    const mapped = mapOwnerFromDb({
      id: "own-1",
      name: "Test Owner",
      email: "owner@example.com",
      maskedPhone: "+91 ••••• ••321",
      whatsappRef: "919876543321",
      verified: true,
      memberSince: new Date("2026-12-01T00:00:00Z"),
      responseTimeLabel: "Replies within 2 hrs",
      responseRatePercent: 95,
      status: "active",
    });

    assert.equal("whatsappRef" in mapped, false);
    assert.equal(mapped.whatsappRef, undefined);
    assert.equal(mapped.hasWhatsapp, true);
  });

  it("enforces integer ratings 1..5 in reviewCreateSchema", () => {
    const base = {
      action: "create" as const,
      propertyId: "prop-1",
      comment: "Clean hostel with good Wi-Fi and friendly owner.",
    };
    assert.equal(reviewCreateSchema.safeParse({ ...base, rating: 5 }).success, true);
    assert.equal(reviewCreateSchema.safeParse({ ...base, rating: 4.5 }).success, false);
    assert.equal(reviewCreateSchema.safeParse({ ...base, rating: 0 }).success, false);
    assert.equal(reviewCreateSchema.safeParse({ ...base, rating: 6 }).success, false);
  });

  it("ensures public marketplace and owner profile endpoints use toPublicProperty() and /api/events uses privateJson", () => {
    const marketplaceRoute = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/marketplace/route.ts"),
      "utf8"
    );
    assert.match(marketplaceRoute, /toPublicProperty\(mapPropertyFromDb\(p\)\)/);

    const ownerProfileRoute = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/owners/[id]/route.ts"),
      "utf8"
    );
    assert.match(ownerProfileRoute, /toPublicProperty\(mapPropertyFromDb\(p\)\)/);
    assert.match(ownerProfileRoute, /checkRateLimit/);

    const eventsRoute = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/events/route.ts"),
      "utf8"
    );
    assert.match(eventsRoute, /privateJson/);
  });
});
