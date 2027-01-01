import { z } from "zod";
import { getAllowedStorageOrigin } from "@/lib/site-url";
import {
  APPROX_WALK_TIME_CODES,
  DIETARY_OPTION_CODES,
  DRINKING_WATER_CODES,
  FOOD_TYPE_CODES,
  LAUNDRY_OPTION_CODES,
  POWER_BACKUP_CODES,
  SPOKEN_LANGUAGE_CODES,
  STREET_LIGHTING_CODES,
  TWO_WHEELER_PARKING_CODES,
  VISITOR_POLICY_CODES,
  WATERLOGGING_CODES,
  YES_NO_NOT_PROVIDED_CODES,
  containsExaggeratedSafetyClaim,
  isValidClockTime,
  isValidCurfewValue,
  normalizeClockTime,
  normalizeCurfewValue,
} from "@/lib/property-features";

/**
 * Allows only relative same-origin paths (not protocol-relative //) or HTTPS URLs
 * belonging to the project's Supabase Storage property-images bucket.
 * Blocks javascript:, data:, http://, and arbitrary external tracking URLs.
 */
export function isAllowedPropertyImageUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("\\")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    const configuredOrigin = getAllowedStorageOrigin();
    const isSupabasePropertyBucket =
      parsed.pathname.startsWith("/storage/v1/object/public/property-images/") &&
      (configuredOrigin ? parsed.origin === configuredOrigin : parsed.hostname.endsWith(".supabase.co"));
    return isSupabasePropertyBucket;
  } catch {
    return false;
  }
}

/**
 * Verifies a Supabase Storage property-images URL belongs strictly to `ownerId`'s folder.
 * Blocks cross-owner image hijacking and path-traversal encodings (e.g. `..`, `%2e`, `\`).
 * Relative same-origin paths (not protocol-relative `//`) are permitted only if not targeting storage.
 */
export function isOwnedPropertyImageUrl(val: string, ownerId: string): boolean {
  const trimmed = val.trim();
  if (!trimmed || !ownerId) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("\\")) {
    return !trimmed.includes("/storage/v1/object/") && !trimmed.includes("..");
  }
  if (!isAllowedPropertyImageUrl(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    const marker = "/storage/v1/object/public/property-images/";
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return false;
    const rawSegment = parsed.pathname.slice(idx + marker.length);
    const decoded = decodeURIComponent(rawSegment);
    if (
      decoded.includes("..") ||
      decoded.includes("\\") ||
      decoded.includes("\0") ||
      !decoded.startsWith(`${ownerId}/`)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const safeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    isAllowedPropertyImageUrl,
    "Image URL must come from Kovai PG property storage."
  );

export const MIN_PROPERTY_NAME_LENGTH = 3;
export const MIN_PROPERTY_DESCRIPTION_LENGTH = 10;

export const roomSchema = z
  .object({
    id: z.string().min(1).max(80).optional(),
    label: z.string().trim().min(2, "Room label must be at least 2 characters.").max(60),
    sharing: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    monthlyRent: z
      .number()
      .int("Monthly rent must be a whole number.")
      .min(500, "Monthly rent must be at least ₹500.")
      .max(200000, "Monthly rent cannot exceed ₹2,00,000."),
    deposit: z
      .number()
      .int("Security deposit must be a whole number.")
      .min(0, "Security deposit cannot be negative.")
      .max(500000, "Security deposit cannot exceed ₹5,00,000."),
    totalBeds: z
      .number()
      .int("Total beds must be a whole number.")
      .min(1, "Total beds must be at least 1.")
      .max(500, "Total beds cannot exceed 500."),
    availableBeds: z
      .number()
      .int("Available beds must be a whole number.")
      .min(0, "Available beds cannot be negative.")
      .max(500, "Available beds cannot exceed 500."),
    attachedBathroom: z.boolean(),
    ac: z.boolean(),
  })
  .refine((r) => r.availableBeds <= r.totalBeds, {
    message: "Available beds cannot exceed total beds.",
    path: ["availableBeds"],
  });

export const facilityEnum = z.enum([
  "food",
  "wifi",
  "parking",
  "cctv",
  "power_backup",
  "attached_bathroom",
  "washing_machine",
  "ac",
  "hot_water",
  "study_area",
]);

export const spokenLanguageEnum = z.enum(SPOKEN_LANGUAGE_CODES);
export const foodTypeEnum = z.enum(FOOD_TYPE_CODES);
export const dietaryOptionEnum = z.enum(DIETARY_OPTION_CODES);
export const visitorPolicyEnum = z.enum(VISITOR_POLICY_CODES);
export const laundryOptionEnum = z.enum(LAUNDRY_OPTION_CODES);
export const powerBackupEnum = z.enum(POWER_BACKUP_CODES);
export const approxWalkTimeEnum = z.enum(APPROX_WALK_TIME_CODES);
export const twoWheelerParkingEnum = z.enum(TWO_WHEELER_PARKING_CODES);
export const yesNoNotProvidedEnum = z.enum(YES_NO_NOT_PROVIDED_CODES);
export const streetLightingEnum = z.enum(STREET_LIGHTING_CODES);
export const drinkingWaterEnum = z.enum(DRINKING_WATER_CODES);
export const waterloggingEnum = z.enum(WATERLOGGING_CODES);

function addShortStayAndSafetyIssues(
  val: {
    shortStayAvailable?: boolean;
    shortStayDailyAvailable?: boolean;
    shortStayWeeklyAvailable?: boolean;
    shortStayDailyPrice?: number | null;
    shortStayWeeklyPrice?: number | null;
    waterloggingNotes?: string | null;
    shortStayNotes?: string | null;
  },
  ctx: z.RefinementCtx
) {
  if (val.shortStayAvailable === false) {
    if (val.shortStayDailyAvailable === true || val.shortStayWeeklyAvailable === true) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["shortStayAvailable"],
        message: "Enable short-stay availability before selecting daily or weekly options.",
      });
    }
    if (typeof val.shortStayDailyPrice === "number" && val.shortStayDailyPrice > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["shortStayDailyPrice"],
        message: "Daily price cannot be set when short-stay is unavailable.",
      });
    }
    if (typeof val.shortStayWeeklyPrice === "number" && val.shortStayWeeklyPrice > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["shortStayWeeklyPrice"],
        message: "Weekly price cannot be set when short-stay is unavailable.",
      });
    }
  }

  if (val.shortStayAvailable === true) {
    if (!val.shortStayDailyAvailable && !val.shortStayWeeklyAvailable) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["shortStayAvailable"],
        message: "Select at least Daily stay or Weekly stay when short-stay is enabled.",
      });
    }
    if (val.shortStayDailyAvailable && (val.shortStayDailyPrice === null || val.shortStayDailyPrice === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["shortStayDailyPrice"],
        message: "Enter a valid daily short-stay price.",
      });
    }
    if (val.shortStayWeeklyAvailable && (val.shortStayWeeklyPrice === null || val.shortStayWeeklyPrice === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["shortStayWeeklyPrice"],
        message: "Enter a valid weekly short-stay price.",
      });
    }
  }

  if (val.waterloggingNotes && containsExaggeratedSafetyClaim(val.waterloggingNotes)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["waterloggingNotes"],
      message: "Please use factual descriptions rather than absolute claims like 'never floods' or '100% safe'.",
    });
  }
  if (val.shortStayNotes && containsExaggeratedSafetyClaim(val.shortStayNotes)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["shortStayNotes"],
      message: "Please avoid absolute safety claims in short-stay notes.",
    });
  }
}

const curfewTimeSchema = z
  .string()
  .trim()
  .max(20, "Invalid curfew time.")
  .refine(isValidCurfewValue, "Enter a valid curfew time (e.g. 10:30 PM) or select No curfew.")
  .transform(normalizeCurfewValue);

const visitorTimeSchema = z
  .string()
  .trim()
  .max(20, "Invalid visitor cutoff time.")
  .refine(isValidClockTime, "Enter a valid visitor cutoff time (e.g. 8:00 PM).")
  .transform(normalizeClockTime);

function dedupe<T>(arr: T[]): T[] {
  return Array.from(new Set(arr));
}

function addDiscoveryConsistencyIssues(
  val: {
    foodAvailable?: boolean | null;
    foodTypes?: string[];
    dietaryOptions?: string[];
    foodIncluded?: boolean;
    foodCharge?: number | null;
    visitorPolicy?: string | null;
    visitorTime?: string | null;
    laundryOptions?: string[];
  },
  ctx: z.RefinementCtx
) {
  if (val.foodAvailable === false) {
    if ((val.foodTypes?.length ?? 0) > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["foodTypes"],
        message: "Food types cannot be selected when food is not provided.",
      });
    }
    if ((val.dietaryOptions?.length ?? 0) > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dietaryOptions"],
        message: "Dietary options cannot be selected when food is not provided.",
      });
    }
    if (val.foodIncluded === true) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["foodIncluded"],
        message: "Food cannot be marked included in rent when food is not provided.",
      });
    }
    if (typeof val.foodCharge === "number" && val.foodCharge > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["foodCharge"],
        message: "Food charge cannot be set when food is not provided.",
      });
    }
  }

  if (val.visitorPolicy === "ALLOWED_UNTIL" && !val.visitorTime) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["visitorTime"],
      message: "Specify the time until visitors are allowed (e.g. 8:00 PM).",
    });
  }

  if (
    val.laundryOptions &&
    val.laundryOptions.includes("NOT_AVAILABLE") &&
    val.laundryOptions.length > 1
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["laundryOptions"],
      message: "Not Available cannot be combined with other laundry options.",
    });
  }
}

const normalizedGenderSchema = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .pipe(z.enum(["BOYS", "GIRLS", "UNISEX", "MIXED"]))
  .transform((v): "Boys" | "Girls" | "Unisex" => {
    if (v === "GIRLS") return "Girls";
    if (v === "UNISEX" || v === "MIXED") return "Unisex";
    return "Boys";
  });

export const propertyCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(MIN_PROPERTY_NAME_LENGTH, `Property name must be at least ${MIN_PROPERTY_NAME_LENGTH} characters.`)
    .max(120, "Property name cannot exceed 120 characters."),
  type: z.enum(["PG", "Hostel", "Private Room", "Shared Room"]),
  gender: normalizedGenderSchema.optional(),
  genderCategory: normalizedGenderSchema.optional(),
  description: z
    .string()
    .trim()
    .min(
      MIN_PROPERTY_DESCRIPTION_LENGTH,
      `Description must be at least ${MIN_PROPERTY_DESCRIPTION_LENGTH} characters.`
    )
    .max(2000, "Description cannot exceed 2,000 characters."),
  highlights: z.array(z.string().trim().min(1).max(200)).max(15).optional(),
  houseRules: z.array(z.string().trim().min(1).max(200)).max(15).optional(),
  noticePeriodDays: z.number().int("Notice period must be a whole number.").min(0, "Notice period cannot be negative.").max(180, "Notice period cannot exceed 180 days.").optional(),
  languagesSpoken: z
    .array(spokenLanguageEnum)
    .min(1, "Select at least one language spoken by the owner or warden.")
    .max(6)
    .transform(dedupe),
  foodAvailable: z.boolean().nullable().optional(),
  foodTypes: z.array(foodTypeEnum).max(2).transform(dedupe).optional(),
  dietaryOptions: z.array(dietaryOptionEnum).max(2).transform(dedupe).optional(),
  selfCookingAllowed: z.boolean().nullable().optional(),
  kitchenAvailable: z.boolean().nullable().optional(),
  curfewTime: curfewTimeSchema.nullable().optional(),
  visitorPolicy: visitorPolicyEnum.nullable().optional(),
  visitorTime: visitorTimeSchema.nullable().optional(),
  laundryOptions: z.array(laundryOptionEnum).max(4).transform(dedupe).optional(),
  powerBackup: powerBackupEnum.nullable().optional(),
  nearestMainRoad: z.string().trim().max(100, "Nearest main road cannot exceed 100 characters.").nullable().optional(),
  nearestBusStop: z.string().trim().max(120, "Nearest bus stop cannot exceed 120 characters.").nullable().optional(),
  approxWalkTime: approxWalkTimeEnum.nullable().optional(),
  twoWheelerParking: twoWheelerParkingEnum.nullable().optional(),
  shortStayAvailable: z.boolean().optional(),
  shortStayDailyAvailable: z.boolean().optional(),
  shortStayWeeklyAvailable: z.boolean().optional(),
  shortStayDailyPrice: z
    .number()
    .int("Daily price must be a whole number.")
    .min(100, "Daily price must be at least ₹100.")
    .max(50000, "Daily price cannot exceed ₹50,000.")
    .nullable()
    .optional(),
  shortStayWeeklyPrice: z
    .number()
    .int("Weekly price must be a whole number.")
    .min(500, "Weekly price must be at least ₹500.")
    .max(200000, "Weekly price cannot exceed ₹2,00,000.")
    .nullable()
    .optional(),
  shortStayMinimumNights: z
    .number()
    .int("Minimum nights must be a whole number.")
    .min(1, "Minimum stay must be at least 1 night.")
    .max(30, "Minimum stay cannot exceed 30 nights.")
    .nullable()
    .optional(),
  shortStayNotes: z.string().trim().max(300, "Short-stay notes cannot exceed 300 characters.").nullable().optional(),
  entranceCctv: yesNoNotProvidedEnum.optional(),
  securityGuard: yesNoNotProvidedEnum.optional(),
  streetLighting: streetLightingEnum.optional(),
  secureEntrance: yesNoNotProvidedEnum.optional(),
  drinkingWaterSource: drinkingWaterEnum.optional(),
  waterloggingStatus: waterloggingEnum.optional(),
  waterloggingNotes: z.string().trim().max(300, "Waterlogging note cannot exceed 300 characters.").nullable().optional(),
  foodCharge: z.number().int().min(0).max(50000).nullable().optional(),
  foodIncluded: z.boolean().optional(),
  electricityCharge: z.number().int().min(0).max(50000).nullable().optional(),
  electricityIncluded: z.boolean().optional(),
  maintenanceCharge: z.number().int().min(0).max(50000).nullable().optional(),
  maintenanceIncluded: z.boolean().optional(),
  otherMonthlyCharge: z.number().int().min(0).max(50000).nullable().optional(),
  otherChargeLabel: z.string().trim().max(80).nullable().optional(),
  location: z.object({
    address: z.string().trim().min(5, "Street address must be at least 5 characters.").max(300),
    area: z.string().trim().min(2, "Please select an area or locality.").max(80),
    city: z.string().trim().min(2).max(60).default("Coimbatore"),
    state: z.string().trim().min(2).max(60).default("Tamil Nadu"),
    pincode: z.string().regex(/^\d{6}$/, "Pincode must be a 6-digit number."),
    placeId: z.string().max(120).optional(),
    coordinates: z.object({
      lat: z.number().min(10.7, "Property must be within Coimbatore service bounds.").max(11.35, "Property must be within Coimbatore service bounds."),
      lng: z.number().min(76.65, "Property must be within Coimbatore service bounds.").max(77.3, "Property must be within Coimbatore service bounds."),
    }),
  }),
  rooms: z.array(roomSchema).min(1, "Add at least one room option.").max(20),
  facilities: z.array(facilityEnum).max(10).default([]),
  images: z
    .array(
      z.object({
        id: z.string().min(1).max(80).optional(),
        url: safeUrlSchema,
        alt: z.string().trim().min(2).max(160),
        category: z.enum(["exterior", "room", "common", "bathroom"]),
        isPrimary: z.boolean().optional(),
      })
    )
    .max(20)
    .default([]),
  nearbyColleges: z
    .array(
      z.object({
        collegeId: z.string().min(1).max(80),
        distanceKm: z.number().min(0).max(100),
      })
    )
    .max(10)
    .optional(),
}).superRefine((v, ctx) => {
  if (!v.gender && !v.genderCategory) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["gender"],
      message: "Please select who this accommodation is for.",
    });
  }
  addDiscoveryConsistencyIssues(v, ctx);
  addShortStayAndSafetyIssues(v, ctx);
});

export type CreatePropertyInput = z.input<typeof propertyCreateSchema>;

export function getFirstValidationMessage(
  error: z.ZodError,
  fallback = "Please check the property details and try again."
): string {
  const issue = error.issues[0];
  if (!issue) return fallback;
  return issue.message || fallback;
}

export const propertyPatchSchema = z.object({
  availableBeds: z.number().int().min(0).max(500).optional(),
  roomUpdates: z
    .array(
      z.object({
        roomId: z.string().trim().min(1).max(80),
        availableBeds: z.number().int().min(0).max(500),
      })
    )
    .max(20)
    .optional(),
  listingStatus: z.enum(["active", "paused", "full", "draft", "suspended"]).optional(),
  verificationStatus: z.enum(["verified", "pending", "changes_requested", "rejected"]).optional(),
  verificationNote: z.string().trim().max(500).optional(),
  name: z
    .string()
    .trim()
    .min(MIN_PROPERTY_NAME_LENGTH, `Property name must be at least ${MIN_PROPERTY_NAME_LENGTH} characters.`)
    .max(120)
    .optional(),
  description: z
    .string()
    .trim()
    .min(
      MIN_PROPERTY_DESCRIPTION_LENGTH,
      `Description must be at least ${MIN_PROPERTY_DESCRIPTION_LENGTH} characters.`
    )
    .max(2000)
    .optional(),
  type: z.enum(["PG", "Hostel", "Private Room", "Shared Room"]).optional(),
  gender: normalizedGenderSchema.optional(),
  genderCategory: normalizedGenderSchema.optional(),
  houseRules: z.array(z.string().trim().min(1).max(200)).max(15).optional(),
  noticePeriodDays: z.number().int("Notice period must be a whole number.").min(0, "Notice period cannot be negative.").max(180, "Notice period cannot exceed 180 days.").optional(),
  languagesSpoken: z
    .array(spokenLanguageEnum)
    .min(1, "Select at least one language spoken by the owner or warden.")
    .max(6)
    .transform(dedupe)
    .optional(),
  foodAvailable: z.boolean().nullable().optional(),
  foodTypes: z.array(foodTypeEnum).max(2).transform(dedupe).optional(),
  dietaryOptions: z.array(dietaryOptionEnum).max(2).transform(dedupe).optional(),
  selfCookingAllowed: z.boolean().nullable().optional(),
  kitchenAvailable: z.boolean().nullable().optional(),
  curfewTime: curfewTimeSchema.nullable().optional(),
  visitorPolicy: visitorPolicyEnum.nullable().optional(),
  visitorTime: visitorTimeSchema.nullable().optional(),
  laundryOptions: z.array(laundryOptionEnum).max(4).transform(dedupe).optional(),
  powerBackup: powerBackupEnum.nullable().optional(),
  nearestMainRoad: z.string().trim().max(100, "Nearest main road cannot exceed 100 characters.").nullable().optional(),
  nearestBusStop: z.string().trim().max(120, "Nearest bus stop cannot exceed 120 characters.").nullable().optional(),
  approxWalkTime: approxWalkTimeEnum.nullable().optional(),
  twoWheelerParking: twoWheelerParkingEnum.nullable().optional(),
  shortStayAvailable: z.boolean().optional(),
  shortStayDailyAvailable: z.boolean().optional(),
  shortStayWeeklyAvailable: z.boolean().optional(),
  shortStayDailyPrice: z
    .number()
    .int("Daily price must be a whole number.")
    .min(100, "Daily price must be at least ₹100.")
    .max(50000, "Daily price cannot exceed ₹50,000.")
    .nullable()
    .optional(),
  shortStayWeeklyPrice: z
    .number()
    .int("Weekly price must be a whole number.")
    .min(500, "Weekly price must be at least ₹500.")
    .max(200000, "Weekly price cannot exceed ₹2,00,000.")
    .nullable()
    .optional(),
  shortStayMinimumNights: z
    .number()
    .int("Minimum nights must be a whole number.")
    .min(1, "Minimum stay must be at least 1 night.")
    .max(30, "Minimum stay cannot exceed 30 nights.")
    .nullable()
    .optional(),
  shortStayNotes: z.string().trim().max(300, "Short-stay notes cannot exceed 300 characters.").nullable().optional(),
  entranceCctv: yesNoNotProvidedEnum.optional(),
  securityGuard: yesNoNotProvidedEnum.optional(),
  streetLighting: streetLightingEnum.optional(),
  secureEntrance: yesNoNotProvidedEnum.optional(),
  drinkingWaterSource: drinkingWaterEnum.optional(),
  waterloggingStatus: waterloggingEnum.optional(),
  waterloggingNotes: z.string().trim().max(300, "Waterlogging note cannot exceed 300 characters.").nullable().optional(),
  foodCharge: z.number().int().min(0).max(50000).nullable().optional(),
  foodIncluded: z.boolean().optional(),
  electricityCharge: z.number().int().min(0).max(50000).nullable().optional(),
  electricityIncluded: z.boolean().optional(),
  maintenanceCharge: z.number().int().min(0).max(50000).nullable().optional(),
  maintenanceIncluded: z.boolean().optional(),
  otherMonthlyCharge: z.number().int().min(0).max(50000).nullable().optional(),
  otherChargeLabel: z.string().trim().max(80).nullable().optional(),
  location: z
    .object({
      address: z.string().trim().min(5, "Street address must be at least 5 characters.").max(300),
      area: z.string().trim().min(2, "Please select an area or locality.").max(80),
      city: z.string().trim().min(2).max(60).default("Coimbatore"),
      state: z.string().trim().min(2).max(60).default("Tamil Nadu"),
      pincode: z.string().regex(/^\d{6}$/, "Pincode must be a 6-digit number."),
      placeId: z.string().max(120).optional(),
      coordinates: z.object({
        lat: z.number().min(10.7, "Property must be within Coimbatore service bounds.").max(11.35, "Property must be within Coimbatore service bounds."),
        lng: z.number().min(76.65, "Property must be within Coimbatore service bounds.").max(77.3, "Property must be within Coimbatore service bounds."),
      }),
    })
    .optional(),
  nearbyColleges: z
    .array(
      z.object({
        collegeId: z.string().min(1).max(80),
        distanceKm: z.number().min(0).max(100),
      })
    )
    .max(10)
    .optional(),
  facilities: z.array(facilityEnum).max(10).optional(),
}).superRefine((v, ctx) => {
  addDiscoveryConsistencyIssues(v, ctx);
  addShortStayAndSafetyIssues(v, ctx);
});

export const propertyVerifySchema = z.object({
  propertyId: z.string().min(1).max(80),
  status: z.enum(["verified", "pending", "changes_requested", "rejected"]),
  notes: z.string().trim().max(500).optional(),
});

export const enquiryCreateSchema = z.object({
  propertyId: z.string().min(1).max(80),
  roomTypeLabel: z.string().trim().min(2).max(80),
  budget: z.number().int().min(500).max(200000),
  preferredMoveInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format."),
  occupants: z.number().int().min(1).max(10).nullable().optional(),
  foodPreference: z.enum(["required", "not_required", "flexible"]).nullable().optional(),
  acPreference: z.enum(["required", "preferred", "not_required"]).nullable().optional(),
  message: z.string().trim().max(1000).optional().default(""),
});

export const studentPreferencesSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    phone: z.string().trim().max(30).nullable().optional(),
    collegeId: z.string().trim().max(80).nullable().optional(),
    preferredArea: z.string().trim().max(80).nullable().optional(),
    gender: normalizedGenderSchema.nullable().optional(),
    budgetMin: z.number().int().min(0).max(200000).nullable().optional(),
    budgetMax: z.number().int().min(0).max(200000).nullable().optional(),
    preferredSharing: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).nullable().optional(),
    foodPreference: z.enum(["required", "not_required", "flexible"]).nullable().optional(),
    acPreference: z.enum(["required", "preferred", "not_required"]).nullable().optional(),
    wifiPreference: z.enum(["required", "preferred", "not_required"]).nullable().optional(),
    maxDistanceKm: z.number().int().min(1).max(50).nullable().optional(),
    requiredFacilities: z.array(facilityEnum).max(10).optional(),
    preferredLanguages: z.array(spokenLanguageEnum).max(6).transform(dedupe).optional(),
    moveInMonth: z.string().trim().max(60).nullable().optional(),
  })
  .refine(
    (v) =>
      v.budgetMin === undefined ||
      v.budgetMin === null ||
      v.budgetMax === undefined ||
      v.budgetMax === null ||
      v.budgetMin <= v.budgetMax,
    { message: "Minimum budget cannot exceed maximum budget.", path: ["budgetMax"] }
  );

export const enquiryPatchSchema = z.object({
  status: z.enum(["sent", "viewed", "contacted", "closed"]),
  note: z.string().trim().max(300).optional(),
});

export const reportCreateSchema = z.object({
  propertyId: z.string().min(1).max(80),
  reason: z.enum([
    "Wrong price",
    "Wrong rent",
    "Wrong location",
    "Wrong accommodation type",
    "Wrong Boys/Girls category",
    "Wrong accommodation category",
    "Property already occupied",
    "Property unavailable",
    "Fake listing",
    "Suspicious owner",
    "Misleading information",
    "Misleading photos",
    "Incorrect information",
    "Safety information appears incorrect",
    "Water information appears incorrect",
    "CCTV/security claim appears incorrect",
    "Waterlogging information appears incorrect",
    "Inappropriate content",
    "Owner issue",
    "Other",
  ]),
  details: z.string().trim().max(1000).optional().default(""),
});

export const reportPatchSchema = z.object({
  status: z.enum(["open", "investigating", "resolved", "dismissed"]),
});

export const locationCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  city: z.string().trim().min(2).max(60).default("Coimbatore"),
  pincode: z.string().regex(/^\d{6}$/, "Pincode must be a 6-digit number."),
  coordinates: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  landmarks: z.array(z.string().trim().max(80)).max(15).default([]),
  active: z.boolean().default(true),
});

export const locationPatchSchema = z.object({
  active: z.boolean(),
});

export const reviewCreateSchema = z.object({
  action: z.literal("create"),
  propertyId: z.string().min(1).max(80),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(10).max(1000),
  roomContext: z.string().trim().max(80).optional(),
});

export const reviewReplySchema = z.object({
  action: z.literal("reply"),
  reviewId: z.string().min(1).max(80),
  message: z.string().trim().min(2).max(600),
});

export const eventSchema = z.object({
  propertyId: z.string().min(1).max(80),
  // ENQUIRY_SENT, PROPERTY_SAVE, PROPERTY_UNSAVE, QR_PREVIEW, QR_DOWNLOAD are strictly server-recorded
  type: z.enum([
    "PROPERTY_VIEW",
    "PHONE_CLICK",
    "WHATSAPP_CLICK",
    "DIRECTIONS_CLICK",
    "IMAGE_VIEW",
    "MAP_VIEW",
    "SHORT_STAY_VIEW",
    "SAFETY_SECTION_VIEW",
    "QR_SCAN",
  ]),
});

export const savedSchema = z.object({
  propertyId: z.string().min(1).max(80),
  saved: z.boolean(),
});
