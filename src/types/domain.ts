export type UserRole = "student" | "owner" | "admin";

export type AccommodationType = "PG" | "Hostel" | "Private Room" | "Shared Room";
export type GenderPreference = "Boys" | "Girls" | "Unisex";
export type GenderCategoryCode = "BOYS" | "GIRLS" | "MIXED";
export type SharingType = 1 | 2 | 3 | 4; // 4 represents 4+ sharing

export type FacilityKey =
  | "food"
  | "wifi"
  | "parking"
  | "cctv"
  | "power_backup"
  | "attached_bathroom"
  | "washing_machine"
  | "ac"
  | "hot_water"
  | "study_area";

export type AvailabilityStatus = "available" | "limited" | "full";
export type VerificationStatus = "verified" | "pending" | "changes_requested" | "rejected";
export type ListingStatus = "active" | "paused" | "full" | "draft" | "suspended";

export type EnquiryStatus = "sent" | "viewed" | "contacted" | "closed";
export type ReportStatus = "open" | "investigating" | "resolved" | "dismissed";

export type AnalyticsEventType =
  | "PROPERTY_VIEW"
  | "PROPERTY_SAVE"
  | "PROPERTY_UNSAVE"
  | "ENQUIRY_SENT"
  | "PHONE_CLICK"
  | "WHATSAPP_CLICK"
  | "DIRECTIONS_CLICK"
  | "IMAGE_VIEW"
  | "MAP_VIEW"
  | "SHORT_STAY_VIEW"
  | "SAFETY_SECTION_VIEW"
  | "QR_PREVIEW"
  | "QR_DOWNLOAD"
  | "QR_SCAN";

export type PreferenceStrength = "required" | "preferred" | "not_required";
export type FoodPreference = "required" | "not_required" | "flexible";

export type SpokenLanguage =
  | "TAMIL"
  | "ENGLISH"
  | "MALAYALAM"
  | "HINDI"
  | "TELUGU"
  | "KANNADA";

export type FoodType = "SOUTH_INDIAN" | "NORTH_INDIAN";
export type DietaryOption = "VEGETARIAN" | "NON_VEGETARIAN";
export type FoodFilterKey =
  | "food_available"
  | "vegetarian"
  | "non_vegetarian"
  | "self_cooking"
  | "north_indian"
  | "south_indian";

export type VisitorPolicy =
  | "ALLOWED"
  | "ALLOWED_UNTIL"
  | "NOT_ALLOWED"
  | "FAMILY_ONLY";

export type LaundryOption =
  | "WASHING_MACHINE"
  | "LAUNDRY_SERVICE"
  | "SELF_LAUNDRY"
  | "NOT_AVAILABLE";

export type PowerBackupOption = "FULL" | "COMMON_AREA" | "PARTIAL" | "NONE";

export type ApproxWalkTime =
  | "UNDER_5"
  | "5_TO_10"
  | "10_TO_15"
  | "15_TO_20"
  | "20_PLUS";

export type TwoWheelerParking = "COVERED" | "OPEN" | "LIMITED" | "NONE";

export type YesNoNotProvided = "YES" | "NO" | "NOT_PROVIDED";
export type StreetLightingStatus = "GOOD" | "LIMITED" | "NOT_PROVIDED";
export type DrinkingWaterSource =
  | "RO"
  | "CORPORATION_WATER"
  | "BOREWELL"
  | "RO_AND_CORPORATION"
  | "OTHER"
  | "NOT_PROVIDED";
export type WaterloggingStatus =
  | "NO_KNOWN_ISSUE"
  | "OCCASIONAL"
  | "REPORTED"
  | "NOT_PROVIDED";

export interface PropertyAnalyticsEvent {
  id: string;
  propertyId: string;
  type: AnalyticsEventType;
  timestamp: string;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

/**
 * Location-ready schema matching future Neon PostgreSQL + Prisma Location table
 * and Google Maps Platform / Mapbox Place metadata.
 */
export interface LocationRecord {
  id: string;
  name: string;
  slug: string;
  city: string;
  pincode: string;
  placeId?: string;
  coordinates: GeoPoint;
  active: boolean;
  propertyCount?: number;
  landmarks: string[];
  description?: string;
}

export interface CollegeLandmark {
  id: string;
  name: string;
  shortName: string;
  area: string;
  coordinates: GeoPoint;
  aliases: string[];
}

export interface Owner {
  id: string;
  name: string;
  email: string;
  bio?: string;
  area?: string;
  maskedPhone: string;
  /** Server-only reference; NEVER returned by public marketplace API */
  whatsappRef?: string;
  /** Public boolean indicating WhatsApp contact is configured */
  hasWhatsapp?: boolean;
  verified: boolean;
  memberSince: string; // ISO date
  responseTimeLabel: string;
  responseRatePercent: number;
  enquiryAlerts?: boolean;
  staleReminders?: boolean;
  propertiesCount: number;
  status: "active" | "pending" | "suspended";
}

export interface Room {
  id: string;
  label: string;
  sharing: SharingType;
  monthlyRent: number;
  deposit: number;
  totalBeds: number;
  availableBeds: number;
  attachedBathroom: boolean;
  ac: boolean;
}

export interface PropertyImage {
  id: string;
  url: string;
  alt: string;
  category: "exterior" | "room" | "common" | "bathroom";
  isPrimary?: boolean;
}

export interface Availability {
  totalBeds: number;
  availableBeds: number;
  status: AvailabilityStatus;
  lastUpdatedAt: string; // ISO timestamp
  updatedBy: "owner" | "admin";
}

export interface AvailabilityUpdate {
  id: string;
  propertyId: string;
  previousBeds: number;
  newBeds: number;
  updatedAt: string;
  updatedBy: "owner" | "admin";
}

export interface Review {
  id: string;
  propertyId: string;
  studentName: string;
  college: string;
  rating: number;
  comment: string;
  roomContext?: string;
  stayedDuration: string;
  createdAt: string;
  ownerReply?: {
    message: string;
    repliedAt: string;
  };
}

export interface PropertyLocation {
  address: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
  placeId?: string;
  coordinates: GeoPoint;
}

export interface NearbyCollegeDistance {
  collegeId: string;
  collegeName: string;
  shortName: string;
  distanceKm: number;
}

export interface Property {
  id: string;
  slug: string;
  name: string;
  type: AccommodationType;
  gender: GenderPreference;
  genderCategory?: GenderCategoryCode;
  description: string;
  highlights: string[];
  houseRules: string[];
  noticePeriodDays: number;
  languagesSpoken?: SpokenLanguage[];
  foodAvailable?: boolean | null;
  foodTypes?: FoodType[];
  dietaryOptions?: DietaryOption[];
  selfCookingAllowed?: boolean | null;
  kitchenAvailable?: boolean | null;
  curfewTime?: string | null;
  visitorPolicy?: VisitorPolicy | null;
  visitorTime?: string | null;
  laundryOptions?: LaundryOption[];
  powerBackup?: PowerBackupOption | null;
  nearestMainRoad?: string | null;
  nearestBusStop?: string | null;
  approxWalkTime?: ApproxWalkTime | null;
  twoWheelerParking?: TwoWheelerParking | null;
  shortStayAvailable?: boolean;
  shortStayDailyAvailable?: boolean;
  shortStayWeeklyAvailable?: boolean;
  shortStayDailyPrice?: number | null;
  shortStayWeeklyPrice?: number | null;
  shortStayMinimumNights?: number | null;
  shortStayNotes?: string | null;
  entranceCctv?: YesNoNotProvided;
  securityGuard?: YesNoNotProvided;
  streetLighting?: StreetLightingStatus;
  secureEntrance?: YesNoNotProvided;
  drinkingWaterSource?: DrinkingWaterSource;
  waterloggingStatus?: WaterloggingStatus;
  waterloggingNotes?: string | null;
  foodCharge?: number | null;
  foodIncluded?: boolean;
  electricityCharge?: number | null;
  electricityIncluded?: boolean;
  maintenanceCharge?: number | null;
  maintenanceIncluded?: boolean;
  otherMonthlyCharge?: number | null;
  otherChargeLabel?: string | null;
  location: PropertyLocation;
  nearbyColleges: NearbyCollegeDistance[];
  rooms: Room[];
  facilities: FacilityKey[];
  images: PropertyImage[];
  availability: Availability;
  ownerId: string;
  verificationStatus: VerificationStatus;
  verificationNote?: string;
  listingStatus: ListingStatus;
  isNew?: boolean;
  isFeatured?: boolean;
  viewsCount: number;
  savesCount?: number;
  enquiriesCount: number;
  contactClicksCount?: number;
  whatsappClicksCount?: number;
  phoneClicksCount?: number;
  directionsClicksCount?: number;
  rating: number | null;
  reviewsCount: number;
  reviews: Review[];
  createdAt: string;
  updatedAt?: string;
  /** Origin of the property record */
  dataSource: "demo" | "database";
}

export interface PropertyVerificationRecord {
  id: string;
  propertyId: string;
  adminId: string;
  status: VerificationStatus;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Student {
  id: string;
  name: string;
  email: string;
  phone?: string;
  collegeId?: string;
  preferredArea?: string;
  gender?: GenderPreference;
  budgetMin?: number;
  budgetMax?: number;
  preferredSharing?: SharingType;
  requiredFacilities?: FacilityKey[];
  foodRequired?: boolean;
  foodPreference?: FoodPreference;
  acPreference?: PreferenceStrength;
  wifiPreference?: PreferenceStrength;
  maxDistanceKm?: number | null;
  moveInMonth?: string;
  preferredLanguages?: SpokenLanguage[];
  joinedAt: string;
  enquiriesCount: number;
  status?: "active" | "suspended";
}

export interface Enquiry {
  id: string;
  propertyId: string;
  propertyName: string;
  propertyArea: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  /** Shared only with the specific listing owner the student enquired with */
  studentPhone?: string | null;
  ownerId: string;
  roomTypeLabel: string;
  budget?: number | null;
  occupants?: number | null;
  foodPreference?: FoodPreference | null;
  acPreference?: PreferenceStrength | null;
  preferredMoveInDate: string;
  message: string;
  status: EnquiryStatus;
  createdAt: string;
  updatedAt: string;
  timeline: Array<{
    status: EnquiryStatus;
    timestamp: string;
    note: string;
  }>;
}

export interface NotificationItem {
  id: string;
  role: UserRole;
  title: string;
  description: string;
  href?: string;
  createdAt: string;
  read: boolean;
  kind?: "availability_alert" | "enquiry" | "verification" | "review" | "system";
}

export interface ListingReport {
  id: string;
  propertyId: string;
  propertyName: string;
  area: string;
  reporterId?: string | null;
  reportedBy: string;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface SearchFilters {
  query: string;
  area: string;
  collegeId: string;
  maxDistanceKm: number | null;
  minRent: number | null;
  maxRent: number | null;
  types: AccommodationType[];
  sharing: SharingType[];
  gender: GenderPreference | "";
  facilities: FacilityKey[];
  languages: SpokenLanguage[];
  foodFilters: FoodFilterKey[];
  availabilityFilter: "" | "available" | "limited";
  shortStayOnly: boolean;
  verifiedOnly: boolean;
  sortBy: "recommended" | "distance" | "rent_asc" | "rent_desc" | "updated" | "rating";
}
