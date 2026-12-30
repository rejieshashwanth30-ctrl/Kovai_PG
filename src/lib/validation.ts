import { z } from "zod";
import { getAllowedStorageOrigin } from "@/lib/site-url";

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
  noticePeriodDays: z.number().int().min(0).max(180).optional(),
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
}).refine((v) => Boolean(v.gender || v.genderCategory), {
  message: "Please select who this accommodation is for.",
  path: ["gender"],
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
  // ENQUIRY_SENT, PROPERTY_SAVE, PROPERTY_UNSAVE are strictly recorded server-side inside transactions
  type: z.enum(["PROPERTY_VIEW", "PHONE_CLICK", "WHATSAPP_CLICK", "DIRECTIONS_CLICK", "IMAGE_VIEW", "MAP_VIEW"]),
});

export const savedSchema = z.object({
  propertyId: z.string().min(1).max(80),
  saved: z.boolean(),
});
