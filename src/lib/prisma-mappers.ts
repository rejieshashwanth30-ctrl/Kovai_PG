import type {
  AccommodationType,
  ApproxWalkTime,
  DietaryOption,
  DrinkingWaterSource,
  GenderPreference,
  Enquiry,
  FoodType,
  LaundryOption,
  ListingReport,
  LocationRecord,
  NotificationItem,
  Owner,
  PowerBackupOption,
  Property,
  SpokenLanguage,
  StreetLightingStatus,
  Student,
  TwoWheelerParking,
  VisitorPolicy,
  WaterloggingStatus,
  YesNoNotProvided,
} from "@/types/domain";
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
} from "@/lib/property-features";

function filterEnumArray<T extends string>(raw: string[] | undefined, allowed: readonly T[]): T[] {
  if (!Array.isArray(raw)) return [];
  const set = new Set<string>(allowed);
  return raw.filter((v): v is T => set.has(v));
}

function asEnumOrNull<T extends string>(raw: string | null | undefined, allowed: readonly T[]): T | null {
  if (!raw) return null;
  return (allowed as readonly string[]).includes(raw) ? (raw as T) : null;
}
import type {
  AccommodationType as DbAccommodationType,
  GenderPreference as DbGenderPreference,
  Prisma,
} from "@prisma/client";

export function toDbAccommodationType(type: AccommodationType): DbAccommodationType {
  switch (type) {
    case "Hostel":
      return "hostel";
    case "Private Room":
      return "private_room";
    case "Shared Room":
      return "shared_room";
    case "PG":
    default:
      return "pg";
  }
}

export function fromDbAccommodationType(type: DbAccommodationType): AccommodationType {
  switch (type) {
    case "hostel":
      return "Hostel";
    case "private_room":
      return "Private Room";
    case "shared_room":
      return "Shared Room";
    case "pg":
    default:
      return "PG";
  }
}

export function toDbGender(gender: GenderPreference): DbGenderPreference {
  switch (gender) {
    case "Girls":
      return "girls";
    case "Unisex":
      return "unisex";
    case "Boys":
    default:
      return "boys";
  }
}

export function toGenderCategory(gender: DbGenderPreference): "BOYS" | "GIRLS" | "MIXED" {
  switch (gender) {
    case "girls":
      return "GIRLS";
    case "unisex":
      return "MIXED";
    case "boys":
    default:
      return "BOYS";
  }
}

export function fromDbGender(gender: DbGenderPreference): GenderPreference {
  switch (gender) {
    case "girls":
      return "Girls";
    case "unisex":
      return "Unisex";
    case "boys":
    default:
      return "Boys";
  }
}

export type DbPropertyWithRelations = Prisma.PropertyGetPayload<{
  include: {
    rooms: true;
    images: true;
    nearbyColleges: { include: { college: true } };
    reviews: true;
  };
}>;

export function mapPropertyFromDb(p: DbPropertyWithRelations): Property {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    type: fromDbAccommodationType(p.type),
    gender: fromDbGender(p.gender),
    genderCategory: toGenderCategory(p.gender),
    description: p.description,
    highlights: p.highlights,
    houseRules: p.houseRules,
    noticePeriodDays: p.noticePeriodDays,
    languagesSpoken: filterEnumArray<SpokenLanguage>(p.languagesSpoken, SPOKEN_LANGUAGE_CODES),
    foodAvailable: p.foodAvailable ?? null,
    foodTypes: filterEnumArray<FoodType>(p.foodTypes, FOOD_TYPE_CODES),
    dietaryOptions: filterEnumArray<DietaryOption>(p.dietaryOptions, DIETARY_OPTION_CODES),
    selfCookingAllowed: p.selfCookingAllowed ?? null,
    kitchenAvailable: p.kitchenAvailable ?? null,
    curfewTime: p.curfewTime ?? null,
    visitorPolicy: asEnumOrNull<VisitorPolicy>(p.visitorPolicy, VISITOR_POLICY_CODES),
    visitorTime: p.visitorTime ?? null,
    laundryOptions: filterEnumArray<LaundryOption>(p.laundryOptions, LAUNDRY_OPTION_CODES),
    powerBackup: asEnumOrNull<PowerBackupOption>(p.powerBackup, POWER_BACKUP_CODES),
    nearestMainRoad: p.nearestMainRoad ?? null,
    nearestBusStop: p.nearestBusStop ?? null,
    approxWalkTime: asEnumOrNull<ApproxWalkTime>(p.approxWalkTime, APPROX_WALK_TIME_CODES),
    twoWheelerParking: asEnumOrNull<TwoWheelerParking>(p.twoWheelerParking, TWO_WHEELER_PARKING_CODES),
    shortStayAvailable: Boolean(p.shortStayAvailable),
    shortStayDailyAvailable: Boolean(p.shortStayDailyAvailable),
    shortStayWeeklyAvailable: Boolean(p.shortStayWeeklyAvailable),
    shortStayDailyPrice: p.shortStayDailyPrice ?? null,
    shortStayWeeklyPrice: p.shortStayWeeklyPrice ?? null,
    shortStayMinimumNights: p.shortStayMinimumNights ?? null,
    shortStayNotes: p.shortStayNotes ?? null,
    entranceCctv: asEnumOrNull<YesNoNotProvided>(p.entranceCctv, YES_NO_NOT_PROVIDED_CODES) ?? "NOT_PROVIDED",
    securityGuard: asEnumOrNull<YesNoNotProvided>(p.securityGuard, YES_NO_NOT_PROVIDED_CODES) ?? "NOT_PROVIDED",
    streetLighting: asEnumOrNull<StreetLightingStatus>(p.streetLighting, STREET_LIGHTING_CODES) ?? "NOT_PROVIDED",
    secureEntrance: asEnumOrNull<YesNoNotProvided>(p.secureEntrance, YES_NO_NOT_PROVIDED_CODES) ?? "NOT_PROVIDED",
    drinkingWaterSource: asEnumOrNull<DrinkingWaterSource>(p.drinkingWaterSource, DRINKING_WATER_CODES) ?? "NOT_PROVIDED",
    waterloggingStatus: asEnumOrNull<WaterloggingStatus>(p.waterloggingStatus, WATERLOGGING_CODES) ?? "NOT_PROVIDED",
    waterloggingNotes: p.waterloggingNotes ?? null,
    foodCharge: p.foodCharge ?? null,
    foodIncluded: p.foodIncluded,
    electricityCharge: p.electricityCharge ?? null,
    electricityIncluded: p.electricityIncluded,
    maintenanceCharge: p.maintenanceCharge ?? null,
    maintenanceIncluded: p.maintenanceIncluded,
    otherMonthlyCharge: p.otherMonthlyCharge ?? null,
    otherChargeLabel: p.otherChargeLabel ?? null,
    location: {
      address: p.address,
      area: p.area,
      city: p.city,
      state: p.state,
      pincode: p.pincode,
      placeId: p.placeId ?? undefined,
      coordinates: { lat: p.lat, lng: p.lng },
    },
    nearbyColleges: p.nearbyColleges
      .map((nc) => ({
        collegeId: nc.collegeId,
        collegeName: nc.college.name,
        shortName: nc.college.shortName,
        distanceKm: Number(nc.distanceKm),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm),
    rooms: p.rooms.map((r) => ({
      id: r.id,
      label: r.label,
      sharing: (r.sharing >= 4 ? 4 : r.sharing) as 1 | 2 | 3 | 4,
      monthlyRent: r.monthlyRent,
      deposit: r.deposit,
      totalBeds: r.totalBeds,
      availableBeds: r.availableBeds,
      attachedBathroom: r.attachedBathroom,
      ac: r.ac,
    })),
    facilities: p.facilities as Property["facilities"],
    images: [...p.images]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((img) => ({
        id: img.id,
        url: img.url,
        alt: img.alt,
        category: img.category as Property["images"][number]["category"],
        isPrimary: img.isPrimary,
      })),
    availability: {
      totalBeds: p.totalBeds,
      availableBeds: p.availableBeds,
      status: p.availabilityStatus,
      lastUpdatedAt: p.availabilityUpdatedAt.toISOString(),
      updatedBy: p.availabilityUpdatedBy === "admin" ? "admin" : "owner",
    },
    ownerId: p.ownerId,
    verificationStatus: p.verificationStatus,
    verificationNote: p.verificationNote ?? undefined,
    listingStatus: p.listingStatus,
    isNew: p.isNew,
    isFeatured: p.isFeatured,
    viewsCount: p.viewsCount,
    savesCount: p.savesCount,
    enquiriesCount: p.enquiriesCount,
    contactClicksCount: p.contactClicksCount,
    whatsappClicksCount: p.whatsappClicksCount,
    phoneClicksCount: p.phoneClicksCount,
    directionsClicksCount: p.directionsClicksCount,
    rating: p.rating !== null ? Number(p.rating) : null,
    reviewsCount: p.reviewsCount,
    reviews: [...p.reviews]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((r) => ({
        id: r.id,
        propertyId: r.propertyId,
        studentName: r.studentName,
        college: r.college,
        rating: Number(r.rating),
        comment: r.comment,
        roomContext: r.roomContext ?? undefined,
        stayedDuration: r.stayedDuration,
        createdAt: r.createdAt.toISOString().slice(0, 10),
        ownerReply:
          r.ownerReply && r.ownerRepliedAt
            ? { message: r.ownerReply, repliedAt: r.ownerRepliedAt.toISOString().slice(0, 10) }
            : undefined,
      })),
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    dataSource: "database",
  };
}

export function mapLocationFromDb(l: {
  id: string;
  name: string;
  slug: string;
  city: string;
  pincode: string;
  placeId: string | null;
  lat: number;
  lng: number;
  active: boolean;
  landmarks: string[];
  description: string | null;
}): LocationRecord {
  return {
    id: l.id,
    name: l.name,
    slug: l.slug,
    city: l.city,
    pincode: l.pincode,
    placeId: l.placeId ?? undefined,
    coordinates: { lat: l.lat, lng: l.lng },
    active: l.active,
    landmarks: l.landmarks,
    description: l.description ?? undefined,
  };
}

export function mapOwnerFromDb(o: {
  id: string;
  name: string;
  email: string;
  bio?: string | null;
  area?: string | null;
  maskedPhone: string;
  whatsappRef?: string;
  verified: boolean;
  memberSince: Date;
  responseTimeLabel: string;
  responseRatePercent: number;
  enquiryAlerts?: boolean;
  staleReminders?: boolean;
  status: Owner["status"];
  _count?: { properties: number };
}): Owner {
  const digits = (o.whatsappRef ?? "").replace(/\D/g, "");
  return {
    id: o.id,
    name: o.name,
    email: o.email,
    bio: o.bio ?? undefined,
    area: o.area ?? undefined,
    maskedPhone: o.maskedPhone,
    hasWhatsapp: digits.length >= 10,
    verified: o.verified,
    memberSince: o.memberSince.toISOString().slice(0, 10),
    responseTimeLabel: o.responseTimeLabel,
    responseRatePercent: o.responseRatePercent,
    enquiryAlerts: o.enquiryAlerts,
    staleReminders: o.staleReminders,
    propertiesCount: o._count?.properties ?? 0,
    status: o.status,
  };
}

export function mapStudentFromDb(s: {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  collegeId: string | null;
  preferredArea: string | null;
  gender: DbGenderPreference | null;
  budgetMin: number | null;
  budgetMax: number | null;
  preferredSharing: number | null;
  requiredFacilities: string[];
  foodRequired: boolean | null;
  foodPreference: string | null;
  acPreference: string | null;
  wifiPreference: string | null;
  maxDistanceKm: number | null;
  moveInMonth: string | null;
  preferredLanguages?: string[];
  enquiriesCount: number;
  status: "active" | "pending" | "suspended";
  joinedAt: Date;
}): Student {
  return {
    id: s.id,
    name: s.name,
    email: s.email,
    phone: s.phone ?? undefined,
    collegeId: s.collegeId ?? undefined,
    preferredArea: s.preferredArea ?? undefined,
    gender: s.gender ? fromDbGender(s.gender) : undefined,
    budgetMin: s.budgetMin ?? undefined,
    budgetMax: s.budgetMax ?? undefined,
    preferredSharing: s.preferredSharing ? (s.preferredSharing as 1 | 2 | 3 | 4) : undefined,
    requiredFacilities: s.requiredFacilities as Student["requiredFacilities"],
    foodRequired: s.foodRequired ?? undefined,
    foodPreference:
      s.foodPreference === "required" || s.foodPreference === "not_required" || s.foodPreference === "flexible"
        ? s.foodPreference
        : undefined,
    acPreference:
      s.acPreference === "required" || s.acPreference === "preferred" || s.acPreference === "not_required"
        ? s.acPreference
        : undefined,
    wifiPreference:
      s.wifiPreference === "required" || s.wifiPreference === "preferred" || s.wifiPreference === "not_required"
        ? s.wifiPreference
        : undefined,
    maxDistanceKm: s.maxDistanceKm ?? null,
    moveInMonth: s.moveInMonth ?? undefined,
    preferredLanguages: filterEnumArray<SpokenLanguage>(s.preferredLanguages, SPOKEN_LANGUAGE_CODES),
    joinedAt: s.joinedAt.toISOString().slice(0, 10),
    enquiriesCount: s.enquiriesCount,
    status: s.status === "suspended" ? "suspended" : "active",
  };
}

export function mapEnquiryFromDb(
  e: Prisma.EnquiryGetPayload<{ include: { timeline: true } }> & {
    student?: { phone: string | null } | null;
  }
): Enquiry {
  return {
    id: e.id,
    propertyId: e.propertyId,
    propertyName: e.propertyName,
    propertyArea: e.propertyArea,
    studentId: e.studentId,
    studentName: e.studentName,
    studentEmail: e.studentEmail,
    studentPhone: e.student?.phone ?? null,
    ownerId: e.ownerId,
    roomTypeLabel: e.roomTypeLabel,
    budget: e.budget ?? null,
    occupants: e.occupants ?? null,
    foodPreference:
      e.foodPreference === "required" || e.foodPreference === "not_required" || e.foodPreference === "flexible"
        ? e.foodPreference
        : null,
    acPreference:
      e.acPreference === "required" || e.acPreference === "preferred" || e.acPreference === "not_required"
        ? e.acPreference
        : null,
    preferredMoveInDate: e.preferredMoveInDate.toISOString().slice(0, 10),
    message: e.message,
    status: e.status,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
    timeline: [...e.timeline]
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
      .map((t) => ({
        status: t.status,
        timestamp: t.timestamp.toISOString(),
        note: t.note,
      })),
  };
}

export function mapReportFromDb(r: {
  id: string;
  propertyId: string;
  propertyName: string;
  area: string;
  reporterId: string | null;
  reportedBy: string;
  reason: string;
  details: string;
  status: ListingReport["status"];
  createdAt: Date;
  updatedAt: Date;
}): ListingReport {
  return {
    id: r.id,
    propertyId: r.propertyId,
    propertyName: r.propertyName,
    area: r.area,
    reporterId: r.reporterId ?? null,
    reportedBy: r.reportedBy,
    reason: r.reason,
    details: r.details,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

/**
 * Strips private owner analytics counters and internal admin moderation notes
 * before returning a Property record to unauthenticated users or non-owners.
 */
export function toPublicProperty(property: Property): Property {
  return {
    ...property,
    verificationNote: undefined,
    viewsCount: 0,
    savesCount: 0,
    enquiriesCount: 0,
    contactClicksCount: 0,
    whatsappClicksCount: 0,
    phoneClicksCount: 0,
    directionsClicksCount: 0,
  };
}

export function mapNotificationFromDb(n: {
  id: string;
  role: NotificationItem["role"];
  kind: NonNullable<NotificationItem["kind"]>;
  title: string;
  description: string;
  href: string | null;
  read: boolean;
  createdAt: Date;
}): NotificationItem {
  return {
    id: n.id,
    role: n.role,
    kind: n.kind,
    title: n.title,
    description: n.description,
    href: n.href ?? undefined,
    read: n.read,
    createdAt: n.createdAt.toISOString(),
  };
}
