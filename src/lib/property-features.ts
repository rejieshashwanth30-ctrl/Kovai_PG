import type {
  ApproxWalkTime,
  DietaryOption,
  DrinkingWaterSource,
  FoodFilterKey,
  FoodType,
  LaundryOption,
  PowerBackupOption,
  Property,
  SpokenLanguage,
  StreetLightingStatus,
  TwoWheelerParking,
  VisitorPolicy,
  WaterloggingStatus,
  YesNoNotProvided,
} from "@/types/domain";

export const SPOKEN_LANGUAGE_CODES = [
  "TAMIL",
  "ENGLISH",
  "MALAYALAM",
  "HINDI",
  "TELUGU",
  "KANNADA",
] as const satisfies readonly SpokenLanguage[];

export const SPOKEN_LANGUAGES: Array<{ value: SpokenLanguage; label: string }> = [
  { value: "TAMIL", label: "Tamil" },
  { value: "ENGLISH", label: "English" },
  { value: "MALAYALAM", label: "Malayalam" },
  { value: "HINDI", label: "Hindi" },
  { value: "TELUGU", label: "Telugu" },
  { value: "KANNADA", label: "Kannada" },
];

export const SPOKEN_LANGUAGE_LABELS: Record<SpokenLanguage, string> = {
  TAMIL: "Tamil",
  ENGLISH: "English",
  MALAYALAM: "Malayalam",
  HINDI: "Hindi",
  TELUGU: "Telugu",
  KANNADA: "Kannada",
};

export const FOOD_TYPE_CODES = [
  "SOUTH_INDIAN",
  "NORTH_INDIAN",
] as const satisfies readonly FoodType[];

export const FOOD_TYPES: Array<{ value: FoodType; label: string }> = [
  { value: "SOUTH_INDIAN", label: "South Indian" },
  { value: "NORTH_INDIAN", label: "North Indian" },
];

export const FOOD_TYPE_LABELS: Record<FoodType, string> = {
  SOUTH_INDIAN: "South Indian",
  NORTH_INDIAN: "North Indian",
};

export const DIETARY_OPTION_CODES = [
  "VEGETARIAN",
  "NON_VEGETARIAN",
] as const satisfies readonly DietaryOption[];

export const DIETARY_OPTIONS: Array<{ value: DietaryOption; label: string }> = [
  { value: "VEGETARIAN", label: "Vegetarian" },
  { value: "NON_VEGETARIAN", label: "Non-Vegetarian" },
];

export const DIETARY_OPTION_LABELS: Record<DietaryOption, string> = {
  VEGETARIAN: "Vegetarian",
  NON_VEGETARIAN: "Non-Vegetarian",
};

export const FOOD_FILTER_OPTIONS: Array<{ value: FoodFilterKey; label: string }> = [
  { value: "food_available", label: "Food available" },
  { value: "vegetarian", label: "Vegetarian" },
  { value: "non_vegetarian", label: "Non-Vegetarian" },
  { value: "self_cooking", label: "Self cooking" },
  { value: "north_indian", label: "North Indian" },
  { value: "south_indian", label: "South Indian" },
];

export const CURFEW_PRESETS = [
  { value: "10:00 PM", label: "10:00 PM" },
  { value: "10:30 PM", label: "10:30 PM" },
  { value: "11:00 PM", label: "11:00 PM" },
  { value: "12:00 AM", label: "12:00 AM" },
  { value: "NO_CURFEW", label: "No curfew" },
] as const;

export const VISITOR_POLICY_CODES = [
  "ALLOWED",
  "ALLOWED_UNTIL",
  "NOT_ALLOWED",
  "FAMILY_ONLY",
] as const satisfies readonly VisitorPolicy[];

export const VISITOR_POLICIES: Array<{ value: VisitorPolicy; label: string }> = [
  { value: "ALLOWED", label: "Visitors Allowed" },
  { value: "ALLOWED_UNTIL", label: "Visitors Allowed Until Specific Time" },
  { value: "NOT_ALLOWED", label: "Visitors Not Allowed" },
  { value: "FAMILY_ONLY", label: "Family Visitors Only" },
];

export const VISITOR_POLICY_LABELS: Record<VisitorPolicy, string> = {
  ALLOWED: "Visitors Allowed",
  ALLOWED_UNTIL: "Visitors Allowed Until",
  NOT_ALLOWED: "Visitors Not Allowed",
  FAMILY_ONLY: "Family Visitors Only",
};

export const LAUNDRY_OPTION_CODES = [
  "WASHING_MACHINE",
  "LAUNDRY_SERVICE",
  "SELF_LAUNDRY",
  "NOT_AVAILABLE",
] as const satisfies readonly LaundryOption[];

export const LAUNDRY_OPTIONS: Array<{ value: LaundryOption; label: string }> = [
  { value: "WASHING_MACHINE", label: "Washing Machine Available" },
  { value: "LAUNDRY_SERVICE", label: "Laundry Service Available" },
  { value: "SELF_LAUNDRY", label: "Self Laundry" },
  { value: "NOT_AVAILABLE", label: "Not Available" },
];

export const LAUNDRY_OPTION_LABELS: Record<LaundryOption, string> = {
  WASHING_MACHINE: "Washing Machine",
  LAUNDRY_SERVICE: "Laundry Service",
  SELF_LAUNDRY: "Self Laundry",
  NOT_AVAILABLE: "Not Available",
};

export const POWER_BACKUP_CODES = [
  "FULL",
  "COMMON_AREA",
  "PARTIAL",
  "NONE",
] as const satisfies readonly PowerBackupOption[];

export const POWER_BACKUP_OPTIONS: Array<{ value: PowerBackupOption; label: string }> = [
  { value: "FULL", label: "Full Power Backup" },
  { value: "COMMON_AREA", label: "Common Area Backup" },
  { value: "PARTIAL", label: "Partial Backup" },
  { value: "NONE", label: "No Power Backup" },
];

export const POWER_BACKUP_LABELS: Record<PowerBackupOption, string> = {
  FULL: "Full Power Backup",
  COMMON_AREA: "Common Areas",
  PARTIAL: "Partial Backup",
  NONE: "No Power Backup",
};

export const APPROX_WALK_TIME_CODES = [
  "UNDER_5",
  "5_TO_10",
  "10_TO_15",
  "15_TO_20",
  "20_PLUS",
] as const satisfies readonly ApproxWalkTime[];

export const APPROX_WALK_TIMES: Array<{ value: ApproxWalkTime; label: string }> = [
  { value: "UNDER_5", label: "Under 5 min" },
  { value: "5_TO_10", label: "5–10 min" },
  { value: "10_TO_15", label: "10–15 min" },
  { value: "15_TO_20", label: "15–20 min" },
  { value: "20_PLUS", label: "20+ min" },
];

export const APPROX_WALK_TIME_LABELS: Record<ApproxWalkTime, string> = {
  UNDER_5: "Under 5 min",
  "5_TO_10": "5–10 min",
  "10_TO_15": "10–15 min",
  "15_TO_20": "15–20 min",
  "20_PLUS": "20+ min",
};

export const TWO_WHEELER_PARKING_CODES = [
  "COVERED",
  "OPEN",
  "LIMITED",
  "NONE",
] as const satisfies readonly TwoWheelerParking[];

export const TWO_WHEELER_PARKING_OPTIONS: Array<{ value: TwoWheelerParking; label: string }> = [
  { value: "COVERED", label: "Covered Parking" },
  { value: "OPEN", label: "Open Parking" },
  { value: "LIMITED", label: "Limited Parking" },
  { value: "NONE", label: "No Parking" },
];

export const TWO_WHEELER_PARKING_LABELS: Record<TwoWheelerParking, string> = {
  COVERED: "Covered Parking",
  OPEN: "Open Parking",
  LIMITED: "Limited Parking",
  NONE: "No Parking",
};

const CLOCK_12H_RE = /^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i;

/**
 * Validates strictly formatted 12-hour clock strings such as "9:30 PM", "10:00 PM", or "12:00 AM".
 * Rejects invalid times like "25:99 PM", "13:00 PM", "0:30 AM", or free-form strings.
 */
export function isValidClockTime(raw: string): boolean {
  return CLOCK_12H_RE.test(raw.trim());
}

/**
 * Normalizes a validated 12-hour time string into canonical uppercase form, e.g. "09:30 pm" -> "9:30 PM".
 */
export function normalizeClockTime(raw: string): string {
  const m = raw.trim().match(CLOCK_12H_RE);
  if (!m) return raw.trim();
  const hour = Number(m[1]);
  const minutes = m[2];
  const period = m[3].toUpperCase();
  return `${hour}:${minutes} ${period}`;
}

export function isValidCurfewValue(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.toUpperCase() === "NO_CURFEW" || isValidClockTime(trimmed);
}

export function normalizeCurfewValue(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.toUpperCase() === "NO_CURFEW") return "NO_CURFEW";
  return normalizeClockTime(trimmed);
}

export function getLanguageLabel(code: string): string | null {
  return SPOKEN_LANGUAGE_LABELS[code as SpokenLanguage] ?? null;
}

export function getValidLanguages(codes?: readonly string[] | null): SpokenLanguage[] {
  if (!Array.isArray(codes)) return [];
  const seen = new Set<SpokenLanguage>();
  for (const c of codes) {
    if (c in SPOKEN_LANGUAGE_LABELS) {
      seen.add(c as SpokenLanguage);
    }
  }
  return Array.from(seen);
}

/**
 * Compact scannable language indicator for PropertyCard:
 * - [] -> null (never display empty placeholders)
 * - [TAMIL] -> "Tamil"
 * - [TAMIL, ENGLISH] -> "Tamil · English"
 * - [TAMIL, ENGLISH, HINDI] -> "Tamil · English +1"
 * - [TAMIL, ENGLISH, HINDI, MALAYALAM] -> "Tamil · English +2"
 */
export function formatCardLanguagesLabel(codes?: readonly string[] | null): string | null {
  const valid = getValidLanguages(codes);
  if (valid.length === 0) return null;
  if (valid.length === 1) return SPOKEN_LANGUAGE_LABELS[valid[0]];
  if (valid.length === 2) {
    return `${SPOKEN_LANGUAGE_LABELS[valid[0]]} · ${SPOKEN_LANGUAGE_LABELS[valid[1]]}`;
  }
  const extra = valid.length - 2;
  return `${SPOKEN_LANGUAGE_LABELS[valid[0]]} · ${SPOKEN_LANGUAGE_LABELS[valid[1]]} +${extra}`;
}

/**
 * Full accessible list of spoken languages for tooltips / aria-labels.
 */
export function formatAllLanguagesText(codes?: readonly string[] | null): string | null {
  const valid = getValidLanguages(codes);
  if (valid.length === 0) return null;
  return valid.map((c) => SPOKEN_LANGUAGE_LABELS[c]).join(", ");
}

const SHORT_DIETARY_LABELS: Record<DietaryOption, string> = {
  VEGETARIAN: "Veg",
  NON_VEGETARIAN: "Non-Veg",
};

/**
 * Compact non-contradictory food label for PropertyCard.
 * Returns null if owner has not provided any food details.
 */
export function formatCardFoodLabel(property: {
  foodAvailable?: boolean | null;
  foodTypes?: readonly string[] | null;
  dietaryOptions?: readonly string[] | null;
  selfCookingAllowed?: boolean | null;
  kitchenAvailable?: boolean | null;
}): string | null {
  if (property.foodAvailable === false) {
    return property.selfCookingAllowed === true ? "No meals · Self cooking" : "Food not provided";
  }

  const parts: string[] = [];
  for (const t of property.foodTypes ?? []) {
    const label = FOOD_TYPE_LABELS[t as FoodType];
    if (label && !parts.includes(label)) parts.push(label);
  }
  for (const d of property.dietaryOptions ?? []) {
    const label = SHORT_DIETARY_LABELS[d as DietaryOption];
    if (label && !parts.includes(label)) parts.push(label);
  }
  if (parts.length > 0) return parts.join(" · ");
  if (property.foodAvailable === true) {
    return property.selfCookingAllowed === true ? "Food · Self cooking" : "Food provided";
  }
  if (property.selfCookingAllowed === true) return "Self cooking allowed";
  if (property.kitchenAvailable === true) return "Kitchen available";
  return null;
}

/**
 * Concise approximate walking time phrasing for cards & commute rows.
 */
export function formatApproxWalkPhrase(value?: string | null): string | null {
  if (!value) return null;
  const label = APPROX_WALK_TIME_LABELS[value as ApproxWalkTime];
  if (!label) return null;
  return value === "UNDER_5" ? "Under 5 min walk" : `Approx. ${label} walk`;
}

function joinNaturalList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/**
 * Builds factual, non-stuffed SEO metadata clauses from structured property fields.
 * Never emits undefined, null, NaN, or contradictory food phrases.
 */
export function buildPropertySeoSnippet(property: {
  languagesSpoken?: readonly string[] | null;
  foodAvailable?: boolean | null;
  foodTypes?: readonly string[] | null;
  dietaryOptions?: readonly string[] | null;
  selfCookingAllowed?: boolean | null;
  kitchenAvailable?: boolean | null;
  curfewTime?: string | null;
  approxWalkTime?: string | null;
}): string {
  const sentences: string[] = [];

  const validLangs = getValidLanguages(property.languagesSpoken).map(
    (c) => SPOKEN_LANGUAGE_LABELS[c]
  );
  if (validLangs.length > 0) {
    sentences.push(`Languages spoken: ${joinNaturalList(validLangs)}.`);
  }

  const food = getPropertyFoodSummary(property);
  if (food.foodAvailable === false) {
    sentences.push(
      food.selfCookingAllowed === true
        ? "Food not provided; self cooking allowed."
        : "Food not provided."
    );
  } else if (food.foodTypes.length > 0 || food.dietaryOptions.length > 0) {
    sentences.push(`Food: ${[...food.foodTypes, ...food.dietaryOptions].join(", ")}.`);
  } else if (food.foodAvailable === true) {
    sentences.push("Food provided.");
  }

  const curfew = formatCurfewLabel(property.curfewTime);
  if (curfew) {
    sentences.push(
      curfew === "No curfew" ? "House rules: no curfew." : `House rules: gate closes at ${curfew}.`
    );
  }

  const walk = formatApproxWalkPhrase(property.approxWalkTime);
  if (walk) {
    sentences.push(`Nearest bus stop: ${walk.toLowerCase()}.`);
  }

  return sentences.join(" ");
}

export function formatCurfewLabel(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.toUpperCase() === "NO_CURFEW") return "No curfew";
  if (isValidClockTime(trimmed)) return normalizeClockTime(trimmed);
  return null;
}

export function formatVisitorPolicyLabel(
  policy?: string | null,
  visitorTime?: string | null
): string | null {
  if (!policy) return null;
  const key = policy as VisitorPolicy;
  if (!(key in VISITOR_POLICY_LABELS)) return null;
  if (key === "ALLOWED_UNTIL") {
    const cleanTime = visitorTime && isValidClockTime(visitorTime) ? normalizeClockTime(visitorTime) : null;
    return cleanTime ? `Allowed until ${cleanTime}` : "Allowed until set time";
  }
  return VISITOR_POLICY_LABELS[key];
}

export function formatLaundryLabel(options?: string[] | null): string | null {
  if (!Array.isArray(options) || options.length === 0) return null;
  const labels = Array.from(new Set(options))
    .map((opt) => LAUNDRY_OPTION_LABELS[opt as LaundryOption])
    .filter((v): v is string => Boolean(v));
  return labels.length > 0 ? labels.join(", ") : null;
}

export function formatPowerBackupLabel(value?: string | null): string | null {
  if (!value) return null;
  return POWER_BACKUP_LABELS[value as PowerBackupOption] ?? null;
}

export function formatWalkTimeLabel(value?: string | null): string | null {
  if (!value) return null;
  return APPROX_WALK_TIME_LABELS[value as ApproxWalkTime] ?? null;
}

export function formatParkingLabel(value?: string | null): string | null {
  if (!value) return null;
  return TWO_WHEELER_PARKING_LABELS[value as TwoWheelerParking] ?? null;
}

export interface PropertyFoodSummary {
  foodAvailable: boolean | null;
  foodTypes: string[];
  dietaryOptions: string[];
  selfCookingAllowed: boolean | null;
  kitchenAvailable: boolean | null;
  hasAnyData: boolean;
}

export function getPropertyFoodSummary(property: {
  foodAvailable?: boolean | null;
  foodTypes?: readonly string[] | null;
  dietaryOptions?: readonly string[] | null;
  selfCookingAllowed?: boolean | null;
  kitchenAvailable?: boolean | null;
}): PropertyFoodSummary {
  const foodAvailable =
    typeof property.foodAvailable === "boolean" ? property.foodAvailable : null;
  const foodTypes =
    foodAvailable === false
      ? []
      : (property.foodTypes ?? [])
          .map((t) => FOOD_TYPE_LABELS[t as FoodType])
          .filter((v): v is string => Boolean(v));
  const dietaryOptions =
    foodAvailable === false
      ? []
      : (property.dietaryOptions ?? [])
          .map((d) => DIETARY_OPTION_LABELS[d as DietaryOption])
          .filter((v): v is string => Boolean(v));
  const selfCookingAllowed =
    typeof property.selfCookingAllowed === "boolean" ? property.selfCookingAllowed : null;
  const kitchenAvailable =
    typeof property.kitchenAvailable === "boolean" ? property.kitchenAvailable : null;

  const hasAnyData =
    foodAvailable !== null ||
    foodTypes.length > 0 ||
    dietaryOptions.length > 0 ||
    selfCookingAllowed !== null ||
    kitchenAvailable !== null;

  return {
    foodAvailable,
    foodTypes,
    dietaryOptions,
    selfCookingAllowed,
    kitchenAvailable,
    hasAnyData,
  };
}

export interface DisplayInfoRow {
  key: string;
  label: string;
  value: string;
}

export function getHouseRuleRows(
  property: Pick<
    Property,
    "curfewTime" | "visitorPolicy" | "visitorTime" | "noticePeriodDays" | "laundryOptions" | "powerBackup"
  >
): DisplayInfoRow[] {
  const rows: DisplayInfoRow[] = [];
  const curfew = formatCurfewLabel(property.curfewTime);
  if (curfew) rows.push({ key: "curfew", label: "Gate / Curfew", value: curfew });

  const visitor = formatVisitorPolicyLabel(property.visitorPolicy, property.visitorTime);
  if (visitor) rows.push({ key: "visitors", label: "Visitors", value: visitor });

  if (
    typeof property.noticePeriodDays === "number" &&
    Number.isFinite(property.noticePeriodDays) &&
    property.noticePeriodDays >= 0
  ) {
    rows.push({
      key: "notice",
      label: "Notice period",
      value: property.noticePeriodDays === 0 ? "No notice required" : `${property.noticePeriodDays} days`,
    });
  }

  const laundry = formatLaundryLabel(property.laundryOptions);
  if (laundry) rows.push({ key: "laundry", label: "Laundry", value: laundry });

  const power = formatPowerBackupLabel(property.powerBackup);
  if (power) rows.push({ key: "power", label: "Power backup", value: power });

  return rows;
}

export function getCommuteRows(
  property: Pick<
    Property,
    "nearestMainRoad" | "nearestBusStop" | "approxWalkTime" | "twoWheelerParking"
  >
): DisplayInfoRow[] {
  const rows: DisplayInfoRow[] = [];
  if (property.nearestMainRoad?.trim()) {
    rows.push({ key: "mainRoad", label: "Nearest main road", value: property.nearestMainRoad.trim() });
  }
  if (property.nearestBusStop?.trim()) {
    rows.push({ key: "busStop", label: "Nearest bus stop / landmark", value: property.nearestBusStop.trim() });
  }
  const walk = formatApproxWalkPhrase(property.approxWalkTime);
  if (walk) rows.push({ key: "walk", label: "Walking Time", value: walk });

  const parking = formatParkingLabel(property.twoWheelerParking);
  if (parking) rows.push({ key: "parking", label: "Two-wheeler parking", value: parking });

  return rows;
}

export const YES_NO_NOT_PROVIDED_CODES = [
  "YES",
  "NO",
  "NOT_PROVIDED",
] as const satisfies readonly YesNoNotProvided[];

export const STREET_LIGHTING_CODES = [
  "GOOD",
  "LIMITED",
  "NOT_PROVIDED",
] as const satisfies readonly StreetLightingStatus[];

export const DRINKING_WATER_CODES = [
  "RO",
  "CORPORATION_WATER",
  "BOREWELL",
  "RO_AND_CORPORATION",
  "OTHER",
  "NOT_PROVIDED",
] as const satisfies readonly DrinkingWaterSource[];

export const WATERLOGGING_CODES = [
  "NO_KNOWN_ISSUE",
  "OCCASIONAL",
  "REPORTED",
  "NOT_PROVIDED",
] as const satisfies readonly WaterloggingStatus[];

const UNVERIFIED_CLAIM_RE =
  /\b(100%\s*safe|guaranteed\s*safe|never\s*floods|flood[-\s]*proof|government\s*verified)\b/i;

export function containsExaggeratedSafetyClaim(raw: string): boolean {
  return UNVERIFIED_CLAIM_RE.test(raw);
}

export function hasShortStayInfo(property: {
  shortStayAvailable?: boolean | null;
  shortStayDailyAvailable?: boolean | null;
  shortStayWeeklyAvailable?: boolean | null;
  shortStayDailyPrice?: number | null;
  shortStayWeeklyPrice?: number | null;
}): boolean {
  if (property.shortStayAvailable !== true) return false;
  const hasDaily =
    Boolean(property.shortStayDailyAvailable) &&
    typeof property.shortStayDailyPrice === "number" &&
    property.shortStayDailyPrice >= 100;
  const hasWeekly =
    Boolean(property.shortStayWeeklyAvailable) &&
    typeof property.shortStayWeeklyPrice === "number" &&
    property.shortStayWeeklyPrice >= 500;
  return hasDaily || hasWeekly;
}

export function hasSafetyInfo(property: {
  entranceCctv?: string | null;
  securityGuard?: string | null;
  streetLighting?: string | null;
  secureEntrance?: string | null;
  drinkingWaterSource?: string | null;
  waterloggingStatus?: string | null;
}): boolean {
  return [
    property.entranceCctv,
    property.securityGuard,
    property.streetLighting,
    property.secureEntrance,
    property.drinkingWaterSource,
    property.waterloggingStatus,
  ].some((v) => Boolean(v && v !== "NOT_PROVIDED"));
}

export function hasHouseRulesInfo(property: {
  curfewTime?: string | null;
  visitorPolicy?: string | null;
  laundryOptions?: readonly string[] | null;
  powerBackup?: string | null;
  houseRules?: readonly string[] | null;
}): boolean {
  return Boolean(
    property.curfewTime ||
      property.visitorPolicy ||
      (property.laundryOptions && property.laundryOptions.length > 0) ||
      property.powerBackup ||
      (property.houseRules && property.houseRules.length > 0)
  );
}

export function hasCommuteInfo(property: {
  nearestMainRoad?: string | null;
  nearestBusStop?: string | null;
  approxWalkTime?: string | null;
  twoWheelerParking?: string | null;
}): boolean {
  return Boolean(
    property.nearestMainRoad?.trim() ||
      property.nearestBusStop?.trim() ||
      property.approxWalkTime ||
      property.twoWheelerParking
  );
}

export function hasMoveInCostInfo(property: {
  foodCharge?: number | null;
  foodIncluded?: boolean | null;
  electricityCharge?: number | null;
  electricityIncluded?: boolean | null;
  maintenanceCharge?: number | null;
  maintenanceIncluded?: boolean | null;
  otherMonthlyCharge?: number | null;
}): boolean {
  return Boolean(
    property.foodIncluded ||
      property.electricityIncluded ||
      property.maintenanceIncluded ||
      typeof property.foodCharge === "number" ||
      typeof property.electricityCharge === "number" ||
      typeof property.maintenanceCharge === "number" ||
      typeof property.otherMonthlyCharge === "number"
  );
}

export type PropertyFeatureBadgeKind =
  | "short_stay"
  | "safety"
  | "move_in_cost"
  | "house_rules"
  | "getting_around"
  | "languages"
  | "qr_ready";

/**
 * Returns strictly truthful feature badges derived from actual populated property data.
 * Never returns badges for missing/unavailable features.
 */
export function getAvailableFeatureBadges(property: Property): PropertyFeatureBadgeKind[] {
  const badges: PropertyFeatureBadgeKind[] = [];
  if (hasShortStayInfo(property)) badges.push("short_stay");
  if (hasSafetyInfo(property)) badges.push("safety");
  if (getValidLanguages(property.languagesSpoken).length > 0) badges.push("languages");
  if (hasMoveInCostInfo(property)) badges.push("move_in_cost");
  if (hasHouseRulesInfo(property)) badges.push("house_rules");
  if (hasCommuteInfo(property)) badges.push("getting_around");
  if (
    property.verificationStatus === "verified" &&
    (property.listingStatus === "active" || property.listingStatus === "full")
  ) {
    badges.push("qr_ready");
  }
  return badges;
}
