export type UserRole = "student" | "owner" | "admin";

export type AccommodationType = "PG" | "Hostel" | "Private Room" | "Shared Room";
export type GenderPreference = "Boys" | "Girls" | "Unisex";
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
  | "ENQUIRY_SENT"
  | "PHONE_CLICK"
  | "WHATSAPP_CLICK"
  | "DIRECTIONS_CLICK"
  | "IMAGE_VIEW";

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
  maskedPhone: string;
  /** Server-side reference token; raw phone is never rendered in public UI */
  whatsappRef: string;
  verified: boolean;
  memberSince: string; // ISO date
  responseTimeLabel: string;
  responseRatePercent: number;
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
  description: string;
  highlights: string[];
  houseRules: string[];
  noticePeriodDays: number;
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
  /** Internal flag so mock data can be cleanly swapped with Prisma queries */
  dataSource: "demo" | "database";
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
  moveInMonth?: string;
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
  ownerId: string;
  roomTypeLabel: string;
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
  reportedBy: string;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt: string;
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
  availabilityFilter: "" | "available" | "limited";
  verifiedOnly: boolean;
  sortBy: "recommended" | "distance" | "rent_asc" | "rent_desc" | "updated" | "rating";
}
