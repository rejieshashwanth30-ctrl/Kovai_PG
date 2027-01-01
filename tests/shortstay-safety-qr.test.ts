import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  eventSchema,
  propertyCreateSchema,
  propertyPatchSchema,
  reportCreateSchema,
} from "../src/lib/validation";
import {
  containsExaggeratedSafetyClaim,
  getAvailableFeatureBadges,
  hasSafetyInfo,
  hasShortStayInfo,
} from "../src/lib/property-features";
import { mapPropertyFromDb, toPublicProperty } from "../src/lib/prisma-mappers";
import {
  buildCanonicalQrUrl,
  getCanonicalQrOrigin,
  isPropertyQrEligible,
} from "../src/lib/qr-standee";
import { DEFAULT_FILTERS, countActiveFilters, filterAndSortProperties } from "../src/lib/search";
import type { Property } from "../src/types/domain";

function makeBaseCreatePayload(overrides: Record<string, unknown> = {}) {
  return {
    name: "Greenview Student Stay",
    type: "PG" as const,
    gender: "Boys" as const,
    description: "Clean student accommodation near Peelamedu bus stop.",
    location: {
      address: "18 Avinashi Road",
      area: "Peelamedu",
      city: "Coimbatore",
      state: "Tamil Nadu",
      pincode: "641004",
      coordinates: { lat: 11.0282, lng: 77.0029 },
    },
    rooms: [
      {
        label: "2 Sharing",
        sharing: 2 as const,
        monthlyRent: 6500,
        deposit: 10000,
        totalBeds: 6,
        availableBeds: 2,
        attachedBathroom: true,
        ac: false,
      },
    ],
    facilities: ["wifi" as const],
    images: [],
    languagesSpoken: ["TAMIL" as const, "ENGLISH" as const],
    ...overrides,
  };
}

function makeLegacyProperty(overrides: Partial<Property> = {}): Property {
  return {
    id: "prop-legacy-1",
    slug: "legacy-pg",
    name: "Legacy PG",
    type: "PG",
    gender: "Boys",
    description: "Legacy record without optional trust details.",
    highlights: [],
    houseRules: [],
    noticePeriodDays: 30,
    location: {
      address: "10 Avinashi Road",
      area: "Peelamedu",
      city: "Coimbatore",
      state: "Tamil Nadu",
      pincode: "641004",
      coordinates: { lat: 11.0282, lng: 77.0029 },
    },
    nearbyColleges: [],
    rooms: [
      {
        id: "r1",
        label: "2 Sharing",
        sharing: 2,
        monthlyRent: 6000,
        deposit: 10000,
        totalBeds: 6,
        availableBeds: 2,
        attachedBathroom: true,
        ac: false,
      },
    ],
    facilities: ["wifi"],
    images: [],
    availability: {
      totalBeds: 6,
      availableBeds: 2,
      status: "limited",
      lastUpdatedAt: "2026-12-31T00:00:00.000Z",
      updatedBy: "owner",
    },
    ownerId: "owner-1",
    verificationStatus: "pending",
    listingStatus: "active",
    viewsCount: 0,
    enquiriesCount: 0,
    rating: null,
    reviewsCount: 0,
    reviews: [],
    createdAt: "2026-12-31T00:00:00.000Z",
    dataSource: "database",
    ...overrides,
  };
}

describe("Short-Stay / Parent Visit Mode", () => {
  it("accepts valid daily, weekly, and combined short-stay configurations", () => {
    assert.equal(
      propertyCreateSchema.safeParse(
        makeBaseCreatePayload({
          shortStayAvailable: true,
          shortStayDailyAvailable: true,
          shortStayDailyPrice: 550,
          shortStayMinimumNights: 2,
          shortStayNotes: "Parents welcome subject to room availability.",
        })
      ).success,
      true
    );

    assert.equal(
      propertyCreateSchema.safeParse(
        makeBaseCreatePayload({
          shortStayAvailable: true,
          shortStayWeeklyAvailable: true,
          shortStayWeeklyPrice: 2800,
        })
      ).success,
      true
    );

    assert.equal(
      propertyCreateSchema.safeParse(
        makeBaseCreatePayload({
          shortStayAvailable: true,
          shortStayDailyAvailable: true,
          shortStayDailyPrice: 500,
          shortStayWeeklyAvailable: true,
          shortStayWeeklyPrice: 2500,
          shortStayMinimumNights: 1,
        })
      ).success,
      true
    );
  });

  it("rejects negative prices, missing prices, disabled flags with prices, and invalid min nights", () => {
    // Negative daily price
    assert.equal(
      propertyCreateSchema.safeParse(
        makeBaseCreatePayload({
          shortStayAvailable: true,
          shortStayDailyAvailable: true,
          shortStayDailyPrice: -500,
        })
      ).success,
      false
    );

    // Negative weekly price
    assert.equal(
      propertyCreateSchema.safeParse(
        makeBaseCreatePayload({
          shortStayAvailable: true,
          shortStayWeeklyAvailable: true,
          shortStayWeeklyPrice: -2000,
        })
      ).success,
      false
    );

    // Enabled without daily or weekly selected
    assert.equal(
      propertyCreateSchema.safeParse(
        makeBaseCreatePayload({
          shortStayAvailable: true,
          shortStayDailyAvailable: false,
          shortStayWeeklyAvailable: false,
        })
      ).success,
      false
    );

    // Daily selected without daily price
    assert.equal(
      propertyCreateSchema.safeParse(
        makeBaseCreatePayload({
          shortStayAvailable: true,
          shortStayDailyAvailable: true,
          shortStayDailyPrice: null,
        })
      ).success,
      false
    );

    // Weekly selected without weekly price
    assert.equal(
      propertyCreateSchema.safeParse(
        makeBaseCreatePayload({
          shortStayAvailable: true,
          shortStayWeeklyAvailable: true,
          shortStayWeeklyPrice: null,
        })
      ).success,
      false
    );

    // Disabled with positive price or flag enabled
    assert.equal(
      propertyPatchSchema.safeParse({
        shortStayAvailable: false,
        shortStayDailyPrice: 500,
      }).success,
      false
    );
    assert.equal(
      propertyPatchSchema.safeParse({
        shortStayAvailable: false,
        shortStayWeeklyAvailable: true,
      }).success,
      false
    );

    // Invalid min nights
    assert.equal(
      propertyPatchSchema.safeParse({
        shortStayAvailable: true,
        shortStayDailyAvailable: true,
        shortStayDailyPrice: 500,
        shortStayMinimumNights: 0,
      }).success,
      false
    );
    assert.equal(
      propertyPatchSchema.safeParse({
        shortStayAvailable: true,
        shortStayDailyAvailable: true,
        shortStayDailyPrice: 500,
        shortStayMinimumNights: 31,
      }).success,
      false
    );
    assert.equal(
      propertyPatchSchema.safeParse({
        shortStayAvailable: true,
        shortStayDailyAvailable: true,
        shortStayDailyPrice: 500,
        shortStayMinimumNights: 2.5,
      }).success,
      false
    );
  });

  it("evaluates hasShortStayInfo truthfully and filters Explore results with shortStayOnly", () => {
    const withoutShortStay = makeLegacyProperty({ id: "p-no-ss", shortStayAvailable: false });
    const brokenShortStay = makeLegacyProperty({
      id: "p-broken-ss",
      shortStayAvailable: true,
      shortStayDailyAvailable: true,
      shortStayDailyPrice: null,
    });
    const withShortStay = makeLegacyProperty({
      id: "p-yes-ss",
      shortStayAvailable: true,
      shortStayDailyAvailable: true,
      shortStayDailyPrice: 500,
    });

    assert.equal(hasShortStayInfo(withoutShortStay), false);
    assert.equal(hasShortStayInfo(brokenShortStay), false);
    assert.equal(hasShortStayInfo(withShortStay), true);

    assert.equal(countActiveFilters({ ...DEFAULT_FILTERS, shortStayOnly: true }), 1);
    const filtered = filterAndSortProperties(
      [withoutShortStay, brokenShortStay, withShortStay],
      { ...DEFAULT_FILTERS, shortStayOnly: true },
      [],
      []
    );
    assert.deepEqual(
      filtered.map((item) => item.property.id),
      ["p-yes-ss"]
    );
  });
});

describe("Safety & Local Reality", () => {
  it("accepts valid structured enums and rejects invalid enums or exaggerated claims", () => {
    assert.equal(
      propertyCreateSchema.safeParse(
        makeBaseCreatePayload({
          entranceCctv: "YES",
          securityGuard: "NO",
          streetLighting: "GOOD",
          secureEntrance: "YES",
          drinkingWaterSource: "RO_AND_CORPORATION",
          waterloggingStatus: "OCCASIONAL",
          waterloggingNotes: "Water may collect near the outer gate after heavy monsoon rain.",
        })
      ).success,
      true
    );

    assert.equal(
      propertyPatchSchema.safeParse({ entranceCctv: "ALWAYS_ON" }).success,
      false
    );
    assert.equal(
      propertyPatchSchema.safeParse({ waterloggingStatus: "FLOOD_PROOF" }).success,
      false
    );

    for (const claim of [
      "This street is 100% safe at all hours.",
      "Guaranteed safe locality.",
      "Road never floods in monsoon.",
      "Building is flood-proof.",
      "Government verified hostel.",
    ]) {
      assert.equal(containsExaggeratedSafetyClaim(claim), true, `Expected claim rejected: ${claim}`);
      assert.equal(
        propertyPatchSchema.safeParse({ waterloggingNotes: claim }).success,
        false,
        `Expected schema rejection for waterloggingNotes: ${claim}`
      );
      assert.equal(
        propertyPatchSchema.safeParse({ shortStayNotes: claim }).success,
        false,
        `Expected schema rejection for shortStayNotes: ${claim}`
      );
    }
  });

  it("reports hasSafetyInfo false when all fields are NOT_PROVIDED and supports new report reasons", () => {
    assert.equal(
      hasSafetyInfo({
        entranceCctv: "NOT_PROVIDED",
        securityGuard: "NOT_PROVIDED",
        streetLighting: "NOT_PROVIDED",
        secureEntrance: "NOT_PROVIDED",
        drinkingWaterSource: "NOT_PROVIDED",
        waterloggingStatus: "NOT_PROVIDED",
      }),
      false
    );
    assert.equal(hasSafetyInfo({ drinkingWaterSource: "RO" }), true);

    for (const reason of [
      "Safety information appears incorrect",
      "Water information appears incorrect",
      "CCTV/security claim appears incorrect",
      "Waterlogging information appears incorrect",
    ] as const) {
      assert.equal(
        reportCreateSchema.safeParse({ propertyId: "prop-1", reason, details: "Checked in person." })
          .success,
        true
      );
    }
  });
});

describe("Analytics Event Guardrails", () => {
  it("allows client-recorded discovery/QR scan events but blocks server-only QR events", () => {
    for (const type of ["SHORT_STAY_VIEW", "SAFETY_SECTION_VIEW", "QR_SCAN"] as const) {
      assert.equal(eventSchema.safeParse({ propertyId: "prop-1", type }).success, true);
    }
    for (const type of ["QR_PREVIEW", "QR_DOWNLOAD"]) {
      assert.equal(eventSchema.safeParse({ propertyId: "prop-1", type }).success, false);
    }
  });
});

describe("PG QR Standee Helpers", () => {
  it("forces canonical production HTTPS domain and rejects localhost/preview domains", () => {
    const prev = process.env.NEXT_PUBLIC_SITE_URL;
    try {
      process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
      assert.equal(getCanonicalQrOrigin(), "https://www.kovaipg.site");
      assert.equal(
        buildCanonicalQrUrl("prop-abc-123"),
        "https://www.kovaipg.site/property/prop-abc-123?src=qr"
      );

      process.env.NEXT_PUBLIC_SITE_URL = "https://kovai-preview-xyz.vercel.app";
      assert.equal(getCanonicalQrOrigin(), "https://www.kovaipg.site");

      process.env.NEXT_PUBLIC_SITE_URL = "https://www.kovaipg.site/";
      assert.equal(getCanonicalQrOrigin(), "https://www.kovaipg.site");
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
      else process.env.NEXT_PUBLIC_SITE_URL = prev;
    }

    assert.throws(() => buildCanonicalQrUrl(""));
    assert.throws(() => buildCanonicalQrUrl("../admin"));
    assert.throws(() => buildCanonicalQrUrl("prop/123"));
    assert.throws(() => buildCanonicalQrUrl("prop?x=1"));
    assert.throws(() => buildCanonicalQrUrl("prop 123"));
  });

  it("enforces QR eligibility strictly for verified active/full properties", () => {
    assert.equal(
      isPropertyQrEligible({ verificationStatus: "verified", listingStatus: "active" }),
      true
    );
    assert.equal(
      isPropertyQrEligible({ verificationStatus: "verified", listingStatus: "full" }),
      true
    );
    for (const verificationStatus of ["pending", "rejected", "changes_requested"]) {
      assert.equal(
        isPropertyQrEligible({ verificationStatus, listingStatus: "active" }),
        false
      );
    }
    for (const listingStatus of ["paused", "draft", "suspended"]) {
      assert.equal(
        isPropertyQrEligible({ verificationStatus: "verified", listingStatus }),
        false
      );
    }
  });
});

describe("DB Mapper, Privacy & Truthful Feature Badges", () => {
  it("sanitizes corrupt safety enum strings and preserves public short-stay/safety fields without private leaks", () => {
    const dbRow = {
      id: "prop-trust-1",
      slug: "trust-pg",
      name: "Trust PG",
      type: "pg" as const,
      gender: "girls" as const,
      description: "Verified women's accommodation.",
      highlights: [],
      houseRules: [],
      noticePeriodDays: 30,
      languagesSpoken: ["TAMIL"],
      foodAvailable: null,
      foodTypes: [],
      dietaryOptions: [],
      selfCookingAllowed: null,
      kitchenAvailable: null,
      curfewTime: null,
      visitorPolicy: null,
      visitorTime: null,
      laundryOptions: [],
      powerBackup: null,
      nearestMainRoad: null,
      nearestBusStop: null,
      approxWalkTime: null,
      twoWheelerParking: null,
      shortStayAvailable: true,
      shortStayDailyAvailable: true,
      shortStayWeeklyAvailable: false,
      shortStayDailyPrice: 600,
      shortStayWeeklyPrice: null,
      shortStayMinimumNights: 2,
      shortStayNotes: "Parents visit allowed.",
      entranceCctv: "YES",
      securityGuard: "CORRUPT_VALUE",
      streetLighting: "GOOD",
      secureEntrance: "UNKNOWN",
      drinkingWaterSource: "RO",
      waterloggingStatus: "NO_KNOWN_ISSUE",
      waterloggingNotes: "Elevated lane.",
      foodCharge: null,
      foodIncluded: false,
      electricityCharge: null,
      electricityIncluded: false,
      maintenanceCharge: null,
      maintenanceIncluded: false,
      otherMonthlyCharge: null,
      otherChargeLabel: null,
      address: "5 Peelamedu Road",
      area: "Peelamedu",
      city: "Coimbatore",
      state: "Tamil Nadu",
      pincode: "641004",
      placeId: null,
      lat: 11.0282,
      lng: 77.0029,
      locationId: null,
      facilities: ["wifi"],
      totalBeds: 6,
      availableBeds: 2,
      availabilityStatus: "limited" as const,
      availabilityUpdatedAt: new Date("2026-12-31T00:00:00Z"),
      availabilityUpdatedBy: "owner",
      ownerId: "owner-1",
      verificationStatus: "verified" as const,
      verificationNote: "Internal reviewer note",
      listingStatus: "active" as const,
      isNew: false,
      isFeatured: false,
      viewsCount: 120,
      savesCount: 15,
      enquiriesCount: 7,
      contactClicksCount: 5,
      whatsappClicksCount: 3,
      phoneClicksCount: 2,
      directionsClicksCount: 8,
      rating: null,
      reviewsCount: 0,
      rooms: [],
      images: [],
      nearbyColleges: [],
      reviews: [],
      createdAt: new Date("2026-12-31T00:00:00Z"),
      updatedAt: new Date("2026-12-31T00:00:00Z"),
    };

    const mapped = mapPropertyFromDb(dbRow);
    assert.equal(mapped.shortStayAvailable, true);
    assert.equal(mapped.shortStayDailyPrice, 600);
    assert.equal(mapped.entranceCctv, "YES");
    assert.equal(mapped.securityGuard, "NOT_PROVIDED");
    assert.equal(mapped.secureEntrance, "NOT_PROVIDED");
    assert.equal(mapped.drinkingWaterSource, "RO");

    const pub = toPublicProperty(mapped);
    assert.equal(pub.verificationNote, undefined);
    assert.equal(pub.viewsCount, 0);
    assert.equal(pub.savesCount, 0);
    assert.equal(pub.enquiriesCount, 0);
    assert.equal(pub.shortStayDailyPrice, 600);
    assert.equal(pub.entranceCctv, "YES");
  });

  it("returns zero fake badges for unverified legacy listings", () => {
    const legacyPending = makeLegacyProperty({ verificationStatus: "pending" });
    assert.deepEqual(getAvailableFeatureBadges(legacyPending), []);

    const legacyVerified = makeLegacyProperty({ verificationStatus: "verified" });
    assert.deepEqual(getAvailableFeatureBadges(legacyVerified), ["qr_ready"]);
  });
});
