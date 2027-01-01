import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  propertyCreateSchema,
  propertyPatchSchema,
  studentPreferencesSchema,
} from "../src/lib/validation";
import {
  buildPropertySeoSnippet,
  formatApproxWalkPhrase,
  formatCardFoodLabel,
  formatCardLanguagesLabel,
  formatCurfewLabel,
  formatVisitorPolicyLabel,
  getCommuteRows,
  getHouseRuleRows,
  getPropertyFoodSummary,
  isValidClockTime,
  normalizeClockTime,
} from "../src/lib/property-features";
import { mapPropertyFromDb, toPublicProperty } from "../src/lib/prisma-mappers";
import { DEFAULT_FILTERS, countActiveFilters, filterAndSortProperties } from "../src/lib/search";
import type { Property } from "../src/types/domain";

function makeBaseCreatePayload() {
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
  };
}

function makeLegacyProperty(overrides: Partial<Property> = {}): Property {
  return {
    id: "prop-legacy-1",
    slug: "legacy-pg",
    name: "Legacy PG",
    type: "PG",
    gender: "Boys",
    description: "Existing listing before new discovery fields.",
    highlights: [],
    houseRules: ["Keep premises quiet after 10 PM"],
    noticePeriodDays: 30,
    location: {
      address: "10 Race Course Road",
      area: "Peelamedu",
      city: "Coimbatore",
      state: "Tamil Nadu",
      pincode: "641004",
      coordinates: { lat: 11.02, lng: 77.0 },
    },
    nearbyColleges: [],
    rooms: [
      {
        id: "r-1",
        label: "2 Sharing",
        sharing: 2,
        monthlyRent: 6000,
        deposit: 10000,
        totalBeds: 4,
        availableBeds: 2,
        attachedBathroom: true,
        ac: false,
      },
    ],
    facilities: ["wifi"],
    images: [],
    availability: {
      totalBeds: 4,
      availableBeds: 2,
      status: "limited",
      lastUpdatedAt: new Date().toISOString(),
      updatedBy: "owner",
    },
    ownerId: "owner-1",
    verificationStatus: "verified",
    listingStatus: "active",
    viewsCount: 100,
    savesCount: 12,
    enquiriesCount: 5,
    contactClicksCount: 3,
    whatsappClicksCount: 2,
    phoneClicksCount: 1,
    directionsClicksCount: 4,
    rating: null,
    reviewsCount: 0,
    reviews: [],
    createdAt: new Date().toISOString(),
    dataSource: "database",
    ...overrides,
  };
}

describe("Multi-language newcomer support", () => {
  it("requires at least 1 valid spoken language on new listings and rejects invalid codes", () => {
    assert.equal(propertyCreateSchema.safeParse(makeBaseCreatePayload()).success, true);

    assert.equal(
      propertyCreateSchema.safeParse({ ...makeBaseCreatePayload(), languagesSpoken: [] }).success,
      false
    );
    assert.equal(
      propertyCreateSchema.safeParse({ ...makeBaseCreatePayload(), languagesSpoken: ["FRENCH"] }).success,
      false
    );
  });

  it("deduplicates spoken languages and validates student preferredLanguages", () => {
    const parsed = propertyCreateSchema.safeParse({
      ...makeBaseCreatePayload(),
      languagesSpoken: ["MALAYALAM", "ENGLISH", "MALAYALAM"],
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.deepEqual(parsed.data.languagesSpoken, ["MALAYALAM", "ENGLISH"]);
    }

    assert.equal(
      studentPreferencesSchema.safeParse({ preferredLanguages: ["TAMIL", "HINDI"] }).success,
      true
    );
    assert.equal(
      studentPreferencesSchema.safeParse({ preferredLanguages: ["SPANISH"] }).success,
      false
    );
  });

  it("formats compact card language indicators cleanly and hides empty values", () => {
    assert.equal(formatCardLanguagesLabel([]), null);
    assert.equal(formatCardLanguagesLabel(undefined), null);
    assert.equal(formatCardLanguagesLabel(["TAMIL"]), "Tamil");
    assert.equal(formatCardLanguagesLabel(["MALAYALAM", "ENGLISH"]), "Malayalam · English");
    assert.equal(formatCardLanguagesLabel(["TAMIL", "ENGLISH", "HINDI"]), "Tamil · English +1");
    assert.equal(
      formatCardLanguagesLabel(["TAMIL", "ENGLISH", "HINDI", "MALAYALAM"]),
      "Tamil · English +2"
    );
  });

  it("formats compact non-contradictory card food, walk phrases, and factual SEO snippets", () => {
    assert.equal(
      formatCardFoodLabel({
        foodAvailable: true,
        foodTypes: ["SOUTH_INDIAN"],
        dietaryOptions: ["VEGETARIAN"],
      }),
      "South Indian · Veg"
    );
    assert.equal(
      formatCardFoodLabel({
        foodAvailable: false,
        foodTypes: ["SOUTH_INDIAN"],
        dietaryOptions: ["VEGETARIAN"],
        selfCookingAllowed: true,
      }),
      "No meals · Self cooking"
    );
    assert.equal(
      formatCardFoodLabel({
        foodAvailable: undefined,
        foodTypes: [],
        dietaryOptions: [],
      }),
      null
    );

    assert.equal(formatApproxWalkPhrase("UNDER_5"), "Under 5 min walk");
    assert.equal(formatApproxWalkPhrase("5_TO_10"), "Approx. 5–10 min walk");
    assert.equal(formatApproxWalkPhrase(null), null);

    const seo = buildPropertySeoSnippet({
      languagesSpoken: ["TAMIL", "ENGLISH", "MALAYALAM"],
      foodAvailable: true,
      foodTypes: ["SOUTH_INDIAN"],
      dietaryOptions: ["VEGETARIAN"],
      curfewTime: "10:30 PM",
      approxWalkTime: "5_TO_10",
    });
    assert.equal(
      seo,
      "Languages spoken: Tamil, English and Malayalam. Food: South Indian, Vegetarian. House rules: gate closes at 10:30 PM. Nearest bus stop: approx. 5–10 min walk."
    );

    // Legacy property with no new fields produces clean empty string (no undefined/null/NaN)
    assert.equal(buildPropertySeoSnippet({}), "");
  });
});

describe("Food preferences validation & consistency", () => {
  it("accepts valid food provided and food not provided configurations", () => {
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        foodAvailable: true,
        foodTypes: ["SOUTH_INDIAN", "NORTH_INDIAN"],
        dietaryOptions: ["VEGETARIAN"],
        selfCookingAllowed: true,
        kitchenAvailable: true,
      }).success,
      true
    );

    // Self cooking allowed is valid even when mess food is not provided
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        foodAvailable: false,
        foodTypes: [],
        dietaryOptions: [],
        foodIncluded: false,
        foodCharge: null,
        selfCookingAllowed: true,
        kitchenAvailable: true,
      }).success,
      true
    );
  });

  it("rejects contradictory Food Not Provided states and invalid enums", () => {
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        foodAvailable: false,
        foodTypes: ["SOUTH_INDIAN"],
      }).success,
      false
    );
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        foodAvailable: false,
        dietaryOptions: ["VEGETARIAN"],
      }).success,
      false
    );
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        foodAvailable: false,
        foodIncluded: true,
      }).success,
      false
    );
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        foodAvailable: true,
        foodTypes: ["ITALIAN"],
      }).success,
      false
    );
  });
});

describe("House rules validation & formatting", () => {
  it("validates clock times, custom curfew, visitor cutoff time, notice period, and laundry rules", () => {
    assert.equal(isValidClockTime("9:30 PM"), true);
    assert.equal(isValidClockTime("10:00 pm"), true);
    assert.equal(normalizeClockTime("09:30 pm"), "9:30 PM");
    assert.equal(isValidClockTime("25:99 PM"), false);
    assert.equal(isValidClockTime("13:00 PM"), false);
    assert.equal(isValidClockTime("whenever"), false);

    assert.equal(formatCurfewLabel("NO_CURFEW"), "No curfew");
    assert.equal(formatCurfewLabel("10:30 PM"), "10:30 PM");
    assert.equal(formatVisitorPolicyLabel("ALLOWED_UNTIL", "8:00 PM"), "Allowed until 8:00 PM");

    // Valid structured house rules
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        curfewTime: "10:30 pm",
        visitorPolicy: "ALLOWED_UNTIL",
        visitorTime: "8:00 pm",
        noticePeriodDays: 30,
        laundryOptions: ["WASHING_MACHINE", "SELF_LAUNDRY"],
        powerBackup: "FULL",
      }).success,
      true
    );

    // Invalid curfew time
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        curfewTime: "25:00 PM",
      }).success,
      false
    );

    // ALLOWED_UNTIL without visitorTime rejected
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        visitorPolicy: "ALLOWED_UNTIL",
      }).success,
      false
    );

    // Invalid noticePeriodDays rejected
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        noticePeriodDays: -5,
      }).success,
      false
    );
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        noticePeriodDays: 15.5,
      }).success,
      false
    );
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        noticePeriodDays: 250,
      }).success,
      false
    );

    // Contradictory laundryOptions rejected
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        laundryOptions: ["NOT_AVAILABLE", "WASHING_MACHINE"],
      }).success,
      false
    );

    // Invalid powerBackup enum rejected
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        powerBackup: "SOLAR_MAGIC",
      }).success,
      false
    );
  });
});

describe("Commute reality validation & display", () => {
  it("accepts valid commute details and rejects invalid walk times, parking enums, and oversized text", () => {
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        nearestMainRoad: "Avinashi Road",
        nearestBusStop: "Peelamedu Signal",
        approxWalkTime: "5_TO_10",
        twoWheelerParking: "COVERED",
      }).success,
      true
    );
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        approxWalkTime: "2_HOURS",
      }).success,
      false
    );
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        twoWheelerParking: "HELICOPTER_PAD",
      }).success,
      false
    );
    assert.equal(
      propertyCreateSchema.safeParse({
        ...makeBaseCreatePayload(),
        nearestMainRoad: "A".repeat(101),
      }).success,
      false
    );
  });
});

describe("Legacy compatibility, owner PATCH updates, and public mapper privacy", () => {
  it("renders legacy records without undefined, null, or NaN", () => {
    const legacy = makeLegacyProperty();
    const food = getPropertyFoodSummary(legacy);
    assert.equal(food.hasAnyData, false);
    assert.deepEqual(food.foodTypes, []);
    assert.deepEqual(food.dietaryOptions, []);

    const houseRows = getHouseRuleRows(legacy);
    // Only noticePeriodDays exists on legacy records; missing curfew/visitors/laundry/power are hidden
    assert.equal(houseRows.length, 1);
    assert.equal(houseRows[0].key, "notice");
    assert.equal(houseRows[0].value, "30 days");

    const commuteRows = getCommuteRows(legacy);
    assert.equal(commuteRows.length, 0);
  });

  it("allows owner partial PATCH updates without requiring legacy languagesSpoken", () => {
    assert.equal(
      propertyPatchSchema.safeParse({
        nearestMainRoad: "Trichy Road",
        twoWheelerParking: "OPEN",
        powerBackup: "COMMON_AREA",
      }).success,
      true
    );

    // Rejects explicitly clearing languagesSpoken to empty array
    assert.equal(propertyPatchSchema.safeParse({ languagesSpoken: [] }).success, false);
  });

  it("preserves new public fields while stripping private analytics & notes in toPublicProperty()", () => {
    const dbRow = {
      id: "prop-1",
      slug: "test-1",
      name: "Test PG",
      type: "pg" as const,
      gender: "boys" as const,
      description: "Clean stay near campus",
      highlights: [],
      houseRules: [],
      noticePeriodDays: 30,
      languagesSpoken: ["TAMIL", "MALAYALAM", "INVALID_LANG"],
      foodAvailable: true,
      foodTypes: ["SOUTH_INDIAN"],
      dietaryOptions: ["VEGETARIAN"],
      selfCookingAllowed: true,
      kitchenAvailable: true,
      curfewTime: "10:30 PM",
      visitorPolicy: "ALLOWED_UNTIL",
      visitorTime: "8:00 PM",
      laundryOptions: ["WASHING_MACHINE"],
      powerBackup: "FULL",
      nearestMainRoad: "Avinashi Road",
      nearestBusStop: "PSG Bus Stop",
      approxWalkTime: "UNDER_5",
      twoWheelerParking: "COVERED",
      shortStayAvailable: false,
      shortStayDailyAvailable: false,
      shortStayWeeklyAvailable: false,
      shortStayDailyPrice: null,
      shortStayWeeklyPrice: null,
      shortStayMinimumNights: null,
      shortStayNotes: null,
      entranceCctv: "NOT_PROVIDED",
      securityGuard: "NOT_PROVIDED",
      streetLighting: "NOT_PROVIDED",
      secureEntrance: "NOT_PROVIDED",
      drinkingWaterSource: "NOT_PROVIDED",
      waterloggingStatus: "NOT_PROVIDED",
      waterloggingNotes: null,
      foodCharge: 0,
      foodIncluded: true,
      electricityCharge: null,
      electricityIncluded: false,
      maintenanceCharge: null,
      maintenanceIncluded: false,
      otherMonthlyCharge: null,
      otherChargeLabel: null,
      address: "10 Avinashi Road",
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
      verificationNote: "Secret admin note",
      listingStatus: "active" as const,
      isNew: true,
      isFeatured: false,
      viewsCount: 250,
      savesCount: 40,
      enquiriesCount: 15,
      contactClicksCount: 9,
      whatsappClicksCount: 7,
      phoneClicksCount: 2,
      directionsClicksCount: 11,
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
    // Invalid legacy/corrupt enum values are stripped safely
    assert.deepEqual(mapped.languagesSpoken, ["TAMIL", "MALAYALAM"]);
    assert.equal(mapped.nearestMainRoad, "Avinashi Road");

    const pub = toPublicProperty(mapped);
    assert.equal(pub.verificationNote, undefined);
    assert.equal(pub.viewsCount, 0);
    assert.equal(pub.savesCount, 0);
    assert.equal(pub.enquiriesCount, 0);
    assert.deepEqual(pub.languagesSpoken, ["TAMIL", "MALAYALAM"]);
    assert.equal(pub.foodAvailable, true);
    assert.equal(pub.curfewTime, "10:30 PM");
  });
});

describe("Explore filtering for languages & food preferences", () => {
  const propA = makeLegacyProperty({
    id: "a",
    languagesSpoken: ["MALAYALAM", "ENGLISH"],
    foodAvailable: true,
    foodTypes: ["SOUTH_INDIAN"],
    dietaryOptions: ["VEGETARIAN"],
    selfCookingAllowed: false,
  });
  const propB = makeLegacyProperty({
    id: "b",
    languagesSpoken: ["TAMIL", "HINDI"],
    foodAvailable: false,
    foodTypes: [],
    dietaryOptions: [],
    selfCookingAllowed: true,
    facilities: ["wifi", "food"], // explicit foodAvailable=false must override legacy facility flag
  });

  it("matches any selected language (OR) and enforces foodAvailable/selfCooking/cuisine filters", () => {
    const langMatch = filterAndSortProperties(
      [propA, propB],
      { ...DEFAULT_FILTERS, languages: ["MALAYALAM", "KANNADA"] },
      [],
      []
    );
    assert.deepEqual(
      langMatch.map((r) => r.property.id),
      ["a"]
    );

    const foodMatch = filterAndSortProperties(
      [propA, propB],
      { ...DEFAULT_FILTERS, foodFilters: ["food_available", "vegetarian"] },
      [],
      []
    );
    assert.deepEqual(
      foodMatch.map((r) => r.property.id),
      ["a"]
    );

    const selfCookMatch = filterAndSortProperties(
      [propA, propB],
      { ...DEFAULT_FILTERS, foodFilters: ["self_cooking"] },
      [],
      []
    );
    assert.deepEqual(
      selfCookMatch.map((r) => r.property.id),
      ["b"]
    );

    assert.equal(
      countActiveFilters({
        ...DEFAULT_FILTERS,
        languages: ["TAMIL"],
        foodFilters: ["vegetarian", "self_cooking"],
      }),
      3
    );
  });
});
