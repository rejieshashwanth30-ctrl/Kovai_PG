"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Star,
  MapPin,
  LocateFixed,
  Upload,
} from "lucide-react";
import type { PickedLocation } from "@/components/owner/location-picker-modal";
import { compressPropertyImage } from "@/lib/image-compress";

const LocationPickerModal = dynamic(
  () => import("@/components/owner/location-picker-modal"),
  { ssr: false }
);
import type {
  AccommodationType,
  ApproxWalkTime,
  DietaryOption,
  DrinkingWaterSource,
  FacilityKey,
  FoodType,
  GenderPreference,
  LaundryOption,
  PowerBackupOption,
  Property,
  PropertyImage as PropertyImageType,
  Room,
  SpokenLanguage,
  StreetLightingStatus,
  TwoWheelerParking,
  VisitorPolicy,
  WaterloggingStatus,
  YesNoNotProvided,
} from "@/types/domain";
import { DEMO_COLLEGES } from "@/data/locations";
import { FACILITIES } from "@/data/facilities";
import {
  APPROX_WALK_TIMES,
  CURFEW_PRESETS,
  DIETARY_OPTIONS,
  FOOD_TYPES,
  LAUNDRY_OPTIONS,
  POWER_BACKUP_OPTIONS,
  SPOKEN_LANGUAGES,
  TWO_WHEELER_PARKING_OPTIONS,
  VISITOR_POLICIES,
  containsExaggeratedSafetyClaim,
  getCommuteRows,
  getHouseRuleRows,
  getPropertyFoodSummary,
  hasSafetyInfo,
  hasShortStayInfo,
  isValidClockTime,
  normalizeClockTime,
  SPOKEN_LANGUAGE_LABELS,
} from "@/lib/property-features";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
import {
  MIN_PROPERTY_DESCRIPTION_LENGTH,
  MIN_PROPERTY_NAME_LENGTH,
  propertyCreateSchema,
  type CreatePropertyInput,
} from "@/lib/validation";
import { haversineKm } from "@/lib/distance";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AccommodationBadge, toGenderCategoryCode } from "@/components/property/accommodation-badge";
import { PropertyImage } from "@/components/ui/property-image";
import { cn, formatINR } from "@/lib/utils";

const STEP_KEYS = [
  "wizard.stepBasics",
  "wizard.stepLocation",
  "wizard.stepRooms",
  "wizard.stepLanguagesFood",
  "wizard.stepHouseRules",
  "wizard.stepShortStaySafety",
  "wizard.stepPhotos",
  "wizard.stepReview",
] as const;

const PRESET_CURFEW_VALUES = new Set<string>(CURFEW_PRESETS.map((c) => c.value));

const MAX_UPLOAD_IMAGES = 12;

export function PropertyFormWizard({ existingProperty }: { existingProperty?: Property }) {
  const router = useRouter();
  const { locations, addProperty, updateProperty } = useMarketplace();
  const { t } = useLanguage();

  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Optional transparent monthly cost breakdown (blank = Not specified)
  const [foodCharge, setFoodCharge] = useState(
    existingProperty?.foodCharge !== null && existingProperty?.foodCharge !== undefined
      ? String(existingProperty.foodCharge)
      : ""
  );
  const [foodIncluded, setFoodIncluded] = useState(Boolean(existingProperty?.foodIncluded));
  const [electricityCharge, setElectricityCharge] = useState(
    existingProperty?.electricityCharge !== null && existingProperty?.electricityCharge !== undefined
      ? String(existingProperty.electricityCharge)
      : ""
  );
  const [electricityIncluded, setElectricityIncluded] = useState(Boolean(existingProperty?.electricityIncluded));
  const [maintenanceCharge, setMaintenanceCharge] = useState(
    existingProperty?.maintenanceCharge !== null && existingProperty?.maintenanceCharge !== undefined
      ? String(existingProperty.maintenanceCharge)
      : ""
  );
  const [maintenanceIncluded, setMaintenanceIncluded] = useState(Boolean(existingProperty?.maintenanceIncluded));
  const [otherMonthlyCharge, setOtherMonthlyCharge] = useState(
    existingProperty?.otherMonthlyCharge !== null && existingProperty?.otherMonthlyCharge !== undefined
      ? String(existingProperty.otherMonthlyCharge)
      : ""
  );
  const [otherChargeLabel, setOtherChargeLabel] = useState(existingProperty?.otherChargeLabel ?? "");

  // Step 1
  const [name, setName] = useState(existingProperty?.name ?? "");
  const [type, setType] = useState<AccommodationType>(existingProperty?.type ?? "PG");
  const [gender, setGender] = useState<GenderPreference | "">(existingProperty?.gender ?? "");
  const [description, setDescription] = useState(existingProperty?.description ?? "");

  // Step 2 — coordinates stay internal; owner picks via interactive map or GPS
  const [address, setAddress] = useState(existingProperty?.location.address ?? "");
  const [area, setArea] = useState(existingProperty?.location.area ?? "Peelamedu");
  const [pincode, setPincode] = useState(existingProperty?.location.pincode ?? "641004");
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: existingProperty?.location.coordinates.lat ?? 11.0282,
    lng: existingProperty?.location.coordinates.lng ?? 77.0029,
  });
  const [locationSource, setLocationSource] = useState<"existing" | "area" | "map" | "gps" | "unconfirmed">(
    existingProperty ? "existing" : "unconfirmed"
  );
  const [locationLabel, setLocationLabel] = useState<string>(
    existingProperty?.location.area ?? ""
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<{ type: "error" | "info"; text: string } | null>(null);

  // Step 3
  const [rooms, setRooms] = useState<Room[]>(() =>
    existingProperty?.rooms ?? [
      {
        id: `room-${Date.now()}`,
        label: "2 Sharing",
        sharing: 2,
        monthlyRent: 6500,
        deposit: 10000,
        totalBeds: 10,
        availableBeds: 3,
        attachedBathroom: true,
        ac: false,
      },
    ]
  );

  // Step 4: Languages & Food
  const [languagesSpoken, setLanguagesSpoken] = useState<SpokenLanguage[]>(
    existingProperty?.languagesSpoken ?? []
  );
  const [foodAvailableState, setFoodAvailableState] = useState<"" | "yes" | "no">(
    existingProperty?.foodAvailable === true
      ? "yes"
      : existingProperty?.foodAvailable === false
        ? "no"
        : ""
  );
  const [foodTypes, setFoodTypes] = useState<FoodType[]>(existingProperty?.foodTypes ?? []);
  const [dietaryOptions, setDietaryOptions] = useState<DietaryOption[]>(
    existingProperty?.dietaryOptions ?? []
  );
  const [selfCookingAllowed, setSelfCookingAllowed] = useState<"" | "yes" | "no">(
    existingProperty?.selfCookingAllowed === true
      ? "yes"
      : existingProperty?.selfCookingAllowed === false
        ? "no"
        : ""
  );
  const [kitchenAvailable, setKitchenAvailable] = useState<"" | "yes" | "no">(
    existingProperty?.kitchenAvailable === true
      ? "yes"
      : existingProperty?.kitchenAvailable === false
        ? "no"
        : ""
  );

  // Step 5: Structured House Rules (reusing noticePeriodDays)
  const initialCurfew = existingProperty?.curfewTime ?? "";
  const initialCurfewIsCustom = Boolean(initialCurfew && !PRESET_CURFEW_VALUES.has(initialCurfew));
  const [curfewPreset, setCurfewPreset] = useState<string>(
    initialCurfewIsCustom ? "CUSTOM" : initialCurfew
  );
  const [customCurfewTime, setCustomCurfewTime] = useState<string>(
    initialCurfewIsCustom ? initialCurfew : ""
  );
  const [visitorPolicy, setVisitorPolicy] = useState<VisitorPolicy | "">(
    existingProperty?.visitorPolicy ?? ""
  );
  const [visitorTime, setVisitorTime] = useState<string>(existingProperty?.visitorTime ?? "");
  const [noticePeriodDays, setNoticePeriodDays] = useState<string>(
    String(existingProperty?.noticePeriodDays ?? 30)
  );
  const [laundryOptions, setLaundryOptions] = useState<LaundryOption[]>(
    existingProperty?.laundryOptions ?? []
  );
  const [powerBackup, setPowerBackup] = useState<PowerBackupOption | "">(
    existingProperty?.powerBackup ?? ""
  );

  // Step 2: Commute reality (optional, separate from map pin)
  const [nearestMainRoad, setNearestMainRoad] = useState<string>(
    existingProperty?.nearestMainRoad ?? ""
  );
  const [nearestBusStop, setNearestBusStop] = useState<string>(
    existingProperty?.nearestBusStop ?? ""
  );
  const [approxWalkTime, setApproxWalkTime] = useState<ApproxWalkTime | "">(
    existingProperty?.approxWalkTime ?? ""
  );
  const [twoWheelerParking, setTwoWheelerParking] = useState<TwoWheelerParking | "">(
    existingProperty?.twoWheelerParking ?? ""
  );

  // Step 5: Facilities
  const [facilities, setFacilities] = useState<FacilityKey[]>(
    existingProperty?.facilities ?? ["wifi", "food", "cctv", "power_backup"]
  );

  // Step 6: Short-Stay / Parent Visit Mode & Safety & Local Reality
  const [shortStayAvailable, setShortStayAvailable] = useState<boolean>(
    Boolean(existingProperty?.shortStayAvailable)
  );
  const [shortStayDailyAvailable, setShortStayDailyAvailable] = useState<boolean>(
    Boolean(existingProperty?.shortStayDailyAvailable)
  );
  const [shortStayWeeklyAvailable, setShortStayWeeklyAvailable] = useState<boolean>(
    Boolean(existingProperty?.shortStayWeeklyAvailable)
  );
  const [shortStayDailyPrice, setShortStayDailyPrice] = useState<string>(
    existingProperty?.shortStayDailyPrice !== null && existingProperty?.shortStayDailyPrice !== undefined
      ? String(existingProperty.shortStayDailyPrice)
      : ""
  );
  const [shortStayWeeklyPrice, setShortStayWeeklyPrice] = useState<string>(
    existingProperty?.shortStayWeeklyPrice !== null && existingProperty?.shortStayWeeklyPrice !== undefined
      ? String(existingProperty.shortStayWeeklyPrice)
      : ""
  );
  const [shortStayMinimumNights, setShortStayMinimumNights] = useState<string>(
    existingProperty?.shortStayMinimumNights !== null && existingProperty?.shortStayMinimumNights !== undefined
      ? String(existingProperty.shortStayMinimumNights)
      : ""
  );
  const [shortStayNotes, setShortStayNotes] = useState<string>(
    existingProperty?.shortStayNotes ?? ""
  );

  const [entranceCctv, setEntranceCctv] = useState<YesNoNotProvided>(
    existingProperty?.entranceCctv ?? "NOT_PROVIDED"
  );
  const [securityGuard, setSecurityGuard] = useState<YesNoNotProvided>(
    existingProperty?.securityGuard ?? "NOT_PROVIDED"
  );
  const [streetLighting, setStreetLighting] = useState<StreetLightingStatus>(
    existingProperty?.streetLighting ?? "NOT_PROVIDED"
  );
  const [secureEntrance, setSecureEntrance] = useState<YesNoNotProvided>(
    existingProperty?.secureEntrance ?? "NOT_PROVIDED"
  );
  const [drinkingWaterSource, setDrinkingWaterSource] = useState<DrinkingWaterSource>(
    existingProperty?.drinkingWaterSource ?? "NOT_PROVIDED"
  );
  const [waterloggingStatus, setWaterloggingStatus] = useState<WaterloggingStatus>(
    existingProperty?.waterloggingStatus ?? "NOT_PROVIDED"
  );
  const [waterloggingNotes, setWaterloggingNotes] = useState<string>(
    existingProperty?.waterloggingNotes ?? ""
  );

  // Step 7 — Real uploaded images ONLY (never pre-populate with sample/demo photos)
  const [images, setImages] = useState<PropertyImageType[]>(existingProperty?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  function handleAreaChange(nextArea: string) {
    setArea(nextArea);
    const match = locations.find((l) => l.name === nextArea);
    if (match) {
      setPincode(match.pincode);
      setCoords({ lat: match.coordinates.lat, lng: match.coordinates.lng });
      setLocationLabel(match.name);
      if (locationSource !== "map" && locationSource !== "gps") {
        setLocationSource("area");
      }
      setGpsNotice(null);
    }
  }

  function handleConfirmMapLocation(picked: PickedLocation) {
    setCoords({ lat: picked.lat, lng: picked.lng });
    setLocationSource(picked.source);
    setLocationLabel(picked.label || area);
    setGpsNotice(null);
    setError("");
    setPickerOpen(false);
  }

  function handleUseCurrentLocation() {
    if (gpsBusy) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsNotice({
        type: "error",
        text: "Location access is unavailable on this device. Please choose your location on the map instead.",
      });
      return;
    }
    setGpsBusy(true);
    setGpsNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsBusy(false);
        const { latitude, longitude } = pos.coords;
        if (latitude < 10.7 || latitude > 11.35 || longitude < 76.65 || longitude > 77.3) {
          setGpsNotice({
            type: "error",
            text: "Your current location is outside Coimbatore bounds. Please choose your PG location on the map.",
          });
          return;
        }
        setCoords({
          lat: Number(latitude.toFixed(6)),
          lng: Number(longitude.toFixed(6)),
        });
        setLocationSource("gps");
        setLocationLabel(`${area} (GPS pin set)`);
        setError("");
        setGpsNotice({
          type: "info",
          text: "Current location captured. Tap Choose Location on Map anytime to adjust the pin.",
        });
      },
      (geoErr) => {
        setGpsBusy(false);
        const text =
          geoErr.code === geoErr.PERMISSION_DENIED
            ? "Location permission denied. You can still select your property using Choose Location on Map."
            : "Could not detect your current location. Please use Choose Location on Map instead.";
        setGpsNotice({ type: "error", text });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  function addRoomRow() {
    setRooms((prev) => [
      ...prev,
      {
        id: `room-${Date.now()}`,
        label: "3 Sharing",
        sharing: 3,
        monthlyRent: 5200,
        deposit: 8000,
        totalBeds: 9,
        availableBeds: 2,
        attachedBathroom: false,
        ac: false,
      },
    ]);
  }

  function updateRoom(id: string, updates: Partial<Room>) {
    setRooms((prev) => prev.map((r) => (r.id === id ? { ...r, ...updates } : r)));
  }

  function removeRoom(id: string) {
    if (rooms.length === 1) return;
    setRooms((prev) => prev.filter((r) => r.id !== id));
  }

  function toggleFacility(key: FacilityKey) {
    setFacilities((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function toggleLanguage(code: SpokenLanguage) {
    setLanguagesSpoken((prev) =>
      prev.includes(code) ? prev.filter((l) => l !== code) : [...prev, code]
    );
    setError("");
  }

  function handleFoodAvailableChange(next: "" | "yes" | "no") {
    setFoodAvailableState(next);
    if (next === "no") {
      setFoodTypes([]);
      setDietaryOptions([]);
      setFoodIncluded(false);
      setFoodCharge("");
    }
    setError("");
  }

  function toggleFoodType(code: FoodType) {
    setFoodTypes((prev) =>
      prev.includes(code) ? prev.filter((t) => t !== code) : [...prev, code]
    );
  }

  function toggleDietary(code: DietaryOption) {
    setDietaryOptions((prev) =>
      prev.includes(code) ? prev.filter((d) => d !== code) : [...prev, code]
    );
  }

  function toggleLaundry(code: LaundryOption) {
    setLaundryOptions((prev) => {
      if (code === "NOT_AVAILABLE") {
        return prev.includes("NOT_AVAILABLE") ? [] : ["NOT_AVAILABLE"];
      }
      const withoutNone = prev.filter((item) => item !== "NOT_AVAILABLE");
      return withoutNone.includes(code)
        ? withoutNone.filter((item) => item !== code)
        : [...withoutNone, code];
    });
    setError("");
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    if (images.length + files.length > MAX_UPLOAD_IMAGES) {
      setUploadError(`You can upload up to ${MAX_UPLOAD_IMAGES} photos.`);
      return;
    }

    setUploadError("");
    setUploading(true);
    try {
      for (const rawFile of files) {
        const file = await compressPropertyImage(rawFile);
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/uploads", {
          method: "POST",
          body: formData,
        });
        const payload = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
        if (!res.ok || !payload.url) {
          setUploadError(payload.error ?? "Photo upload failed. Please try again.");
          return;
        }
        setImages((prev) => [
          ...prev,
          {
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            url: payload.url!,
            alt: name.trim() ? `${name.trim()} photo` : "Property photo",
            category: "room",
            isPrimary: prev.length === 0,
          },
        ]);
      }
    } catch {
      setUploadError("Unable to upload image right now. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  function removeImage(id: string) {
    setImages((prev) => {
      const next = prev.filter((img) => img.id !== id);
      if (next.length > 0 && !next.some((img) => img.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next;
    });
  }

  function setPrimaryImage(id: string) {
    setImages((prev) => prev.map((img) => ({ ...img, isPrimary: img.id === id })));
  }

  function validateStep(targetStep = step): string | null {
    if (targetStep === 0) {
      if (name.trim().length < MIN_PROPERTY_NAME_LENGTH) {
        return `Property name must be at least ${MIN_PROPERTY_NAME_LENGTH} characters.`;
      }
      if (!gender) {
        return "Please select who this accommodation is for.";
      }
      if (description.trim().length < MIN_PROPERTY_DESCRIPTION_LENGTH) {
        return `Description must be at least ${MIN_PROPERTY_DESCRIPTION_LENGTH} characters.`;
      }
    }
    if (targetStep === 1) {
      if (address.trim().length < 5) {
        return "Street address must be at least 5 characters.";
      }
      if (area.trim().length < 2) {
        return "Please select an area or locality.";
      }
      if (!/^\d{6}$/.test(pincode.trim())) {
        return "Pincode must be a 6-digit number.";
      }
      if (
        !Number.isFinite(coords.lat) ||
        !Number.isFinite(coords.lng) ||
        coords.lat < 10.7 ||
        coords.lat > 11.35 ||
        coords.lng < 76.65 ||
        coords.lng > 77.3
      ) {
        return "Please choose a valid property location in Coimbatore using the map picker.";
      }
      if (nearestMainRoad.trim().length > 100) {
        return "Nearest main road cannot exceed 100 characters.";
      }
      if (nearestBusStop.trim().length > 120) {
        return "Nearest bus stop / landmark cannot exceed 120 characters.";
      }
    }
    if (targetStep === 2) {
      for (const r of rooms) {
        if (r.label.trim().length < 2) {
          return "Each room option must have a label of at least 2 characters.";
        }
        if (!Number.isInteger(r.monthlyRent) || r.monthlyRent < 500 || r.monthlyRent > 200000) {
          return "Monthly rent must be a whole number of at least ₹500.";
        }
        if (!Number.isInteger(r.deposit) || r.deposit < 0 || r.deposit > 500000) {
          return "Security deposit must be a non-negative whole number.";
        }
        if (!Number.isInteger(r.totalBeds) || r.totalBeds < 1 || r.totalBeds > 500) {
          return "Total beds must be at least 1.";
        }
        if (!Number.isInteger(r.availableBeds) || r.availableBeds < 0 || r.availableBeds > r.totalBeds) {
          return "Available beds cannot exceed total beds.";
        }
      }
    }
    if (targetStep === 3) {
      if (!existingProperty && languagesSpoken.length === 0) {
        return "Select at least one language spoken by the owner or warden.";
      }
      if (
        existingProperty &&
        (existingProperty.languagesSpoken?.length ?? 0) > 0 &&
        languagesSpoken.length === 0
      ) {
        return "Select at least one language spoken by the owner or warden.";
      }
    }
    if (targetStep === 4) {
      if (curfewPreset === "CUSTOM" && !isValidClockTime(customCurfewTime)) {
        return "Enter a valid curfew time (e.g. 10:30 PM).";
      }
      if (visitorPolicy === "ALLOWED_UNTIL" && !isValidClockTime(visitorTime)) {
        return "Enter a valid visitor cutoff time (e.g. 8:00 PM).";
      }
      const noticeNum = Number(noticePeriodDays);
      if (
        noticePeriodDays.trim() === "" ||
        !Number.isInteger(noticeNum) ||
        noticeNum < 0 ||
        noticeNum > 180
      ) {
        return "Notice period must be a whole number between 0 and 180 days.";
      }
    }
    if (targetStep === 5) {
      if (shortStayAvailable) {
        if (!shortStayDailyAvailable && !shortStayWeeklyAvailable) {
          return "Select Daily stay, Weekly stay, or both when short-stay is enabled.";
        }
        if (shortStayDailyAvailable) {
          const daily = Number(shortStayDailyPrice);
          if (shortStayDailyPrice.trim() === "" || !Number.isInteger(daily) || daily < 100 || daily > 50000) {
            return "Daily short-stay price must be a whole number between ₹100 and ₹50,000.";
          }
        }
        if (shortStayWeeklyAvailable) {
          const weekly = Number(shortStayWeeklyPrice);
          if (shortStayWeeklyPrice.trim() === "" || !Number.isInteger(weekly) || weekly < 500 || weekly > 200000) {
            return "Weekly short-stay price must be a whole number between ₹500 and ₹2,00,000.";
          }
        }
        if (shortStayMinimumNights.trim() !== "") {
          const minNights = Number(shortStayMinimumNights);
          if (!Number.isInteger(minNights) || minNights < 1 || minNights > 30) {
            return "Minimum stay must be a whole number between 1 and 30 nights.";
          }
        }
        if (shortStayNotes.trim().length > 300) {
          return "Short-stay notes cannot exceed 300 characters.";
        }
        if (shortStayNotes.trim() && containsExaggeratedSafetyClaim(shortStayNotes)) {
          return "Please avoid absolute safety claims in short-stay notes.";
        }
      }
      if (waterloggingNotes.trim().length > 300) {
        return "Waterlogging note cannot exceed 300 characters.";
      }
      if (waterloggingNotes.trim() && containsExaggeratedSafetyClaim(waterloggingNotes)) {
        return "Please use factual descriptions rather than absolute claims like 'never floods' or '100% safe'.";
      }
    }
    return null;
  }

  function nextStep() {
    const msg = validateStep(step);
    if (msg) {
      setError(msg);
      return;
    }
    setError("");
    setStep((s) => Math.min(STEP_KEYS.length - 1, s + 1));
  }

  async function handlePublish() {
    if (saving) return;
    for (const s of [0, 1, 2, 3, 4, 5]) {
      const msg = validateStep(s);
      if (msg) {
        setStep(s);
        setError(msg);
        return;
      }
    }
    if (!gender) {
      setStep(0);
      setError("Please select who this accommodation is for.");
      return;
    }

    const nearbyColleges = DEMO_COLLEGES.map((c) => ({
      collegeId: c.id,
      distanceKm: haversineKm(coords, c.coordinates),
    }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 4);

    const parseCharge = (raw: string, included: boolean) => {
      if (included) return 0;
      const trimmed = raw.trim();
      if (!trimmed) return null;
      const n = Number(trimmed);
      return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
    };

    const resolvedFoodAvailable =
      foodAvailableState === "yes" ? true : foodAvailableState === "no" ? false : null;
    const resolvedSelfCooking =
      selfCookingAllowed === "yes" ? true : selfCookingAllowed === "no" ? false : null;
    const resolvedKitchen =
      kitchenAvailable === "yes" ? true : kitchenAvailable === "no" ? false : null;
    const resolvedCurfew =
      curfewPreset === "CUSTOM"
        ? normalizeClockTime(customCurfewTime)
        : curfewPreset || null;
    const resolvedVisitorPolicy = visitorPolicy || null;
    const resolvedVisitorTime =
      resolvedVisitorPolicy === "ALLOWED_UNTIL" ? normalizeClockTime(visitorTime) : null;
    const resolvedNoticeDays = Number(noticePeriodDays);
    const resolvedShortStayDailyPrice =
      shortStayAvailable && shortStayDailyAvailable && shortStayDailyPrice.trim()
        ? Math.round(Number(shortStayDailyPrice))
        : null;
    const resolvedShortStayWeeklyPrice =
      shortStayAvailable && shortStayWeeklyAvailable && shortStayWeeklyPrice.trim()
        ? Math.round(Number(shortStayWeeklyPrice))
        : null;
    const resolvedShortStayMinNights =
      shortStayAvailable && shortStayMinimumNights.trim()
        ? Math.round(Number(shortStayMinimumNights))
        : null;
    const resolvedShortStayNotes =
      shortStayAvailable && shortStayNotes.trim() ? shortStayNotes.trim() : null;
    const resolvedWaterloggingNotes = waterloggingNotes.trim() ? waterloggingNotes.trim() : null;

    const createPayload: CreatePropertyInput = {
      name: name.trim(),
      type,
      gender,
      genderCategory: toGenderCategoryCode(gender),
      description: description.trim(),
      highlights: existingProperty?.highlights ?? ["Direct owner listing with zero brokerage"],
      houseRules: existingProperty?.houseRules ?? [],
      noticePeriodDays: Number.isInteger(resolvedNoticeDays) ? resolvedNoticeDays : 30,
      languagesSpoken,
      foodAvailable: resolvedFoodAvailable,
      foodTypes: resolvedFoodAvailable === false ? [] : foodTypes,
      dietaryOptions: resolvedFoodAvailable === false ? [] : dietaryOptions,
      selfCookingAllowed: resolvedSelfCooking,
      kitchenAvailable: resolvedKitchen,
      curfewTime: resolvedCurfew,
      visitorPolicy: resolvedVisitorPolicy,
      visitorTime: resolvedVisitorTime,
      laundryOptions,
      powerBackup: powerBackup || null,
      nearestMainRoad: nearestMainRoad.trim() || null,
      nearestBusStop: nearestBusStop.trim() || null,
      approxWalkTime: approxWalkTime || null,
      twoWheelerParking: twoWheelerParking || null,
      shortStayAvailable,
      shortStayDailyAvailable: shortStayAvailable ? shortStayDailyAvailable : false,
      shortStayWeeklyAvailable: shortStayAvailable ? shortStayWeeklyAvailable : false,
      shortStayDailyPrice: resolvedShortStayDailyPrice,
      shortStayWeeklyPrice: resolvedShortStayWeeklyPrice,
      shortStayMinimumNights: resolvedShortStayMinNights,
      shortStayNotes: resolvedShortStayNotes,
      entranceCctv,
      securityGuard,
      streetLighting,
      secureEntrance,
      drinkingWaterSource,
      waterloggingStatus,
      waterloggingNotes: resolvedWaterloggingNotes,
      foodCharge: resolvedFoodAvailable === false ? null : parseCharge(foodCharge, foodIncluded),
      foodIncluded: resolvedFoodAvailable === false ? false : foodIncluded,
      electricityCharge: parseCharge(electricityCharge, electricityIncluded),
      electricityIncluded,
      maintenanceCharge: parseCharge(maintenanceCharge, maintenanceIncluded),
      maintenanceIncluded,
      otherMonthlyCharge: otherMonthlyCharge.trim() ? parseCharge(otherMonthlyCharge, false) : null,
      otherChargeLabel: otherChargeLabel.trim() || null,
      location: {
        address: address.trim(),
        area: area.trim(),
        city: "Coimbatore",
        state: "Tamil Nadu",
        pincode: pincode.trim(),
        coordinates: coords,
      },
      nearbyColleges,
      rooms: rooms.map((r) => ({
        id: r.id,
        label: r.label.trim(),
        sharing: r.sharing,
        monthlyRent: Math.round(r.monthlyRent),
        deposit: Math.round(r.deposit),
        totalBeds: Math.round(r.totalBeds),
        availableBeds: Math.round(r.availableBeds),
        attachedBathroom: r.attachedBathroom,
        ac: r.ac,
      })),
      facilities,
      images: images.map((img) => ({
        id: img.id,
        url: img.url,
        alt: img.alt.trim().length >= 2 ? img.alt.trim() : `${name.trim()} photo`,
        category: img.category,
        isPrimary: Boolean(img.isPrimary),
      })),
    };

    // Validate against the EXACT canonical backend Zod schema before calling the network
    if (!existingProperty) {
      const check = propertyCreateSchema.safeParse(createPayload);
      if (!check.success) {
        setError(check.error.issues[0]?.message ?? "Please check the property details and try again.");
        return;
      }
    }

    setSaving(true);
    setError("");
    try {
      const res = existingProperty
        ? await updateProperty(existingProperty.id, {
            name: createPayload.name,
            description: createPayload.description,
            type: createPayload.type,
            gender,
            location: {
              ...createPayload.location,
              city: "Coimbatore",
              state: "Tamil Nadu",
            },
            nearbyColleges: nearbyColleges.map((nc) => {
              const col = DEMO_COLLEGES.find((c) => c.id === nc.collegeId);
              return {
                collegeId: nc.collegeId,
                collegeName: col?.name ?? "",
                shortName: col?.shortName ?? "",
                distanceKm: nc.distanceKm,
              };
            }),
            facilities: createPayload.facilities,
            noticePeriodDays: createPayload.noticePeriodDays,
            ...(languagesSpoken.length > 0 ? { languagesSpoken } : {}),
            foodAvailable: resolvedFoodAvailable,
            foodTypes: resolvedFoodAvailable === false ? [] : foodTypes,
            dietaryOptions: resolvedFoodAvailable === false ? [] : dietaryOptions,
            selfCookingAllowed: resolvedSelfCooking,
            kitchenAvailable: resolvedKitchen,
            curfewTime: resolvedCurfew,
            visitorPolicy: resolvedVisitorPolicy,
            visitorTime: resolvedVisitorTime,
            laundryOptions,
            powerBackup: powerBackup || null,
            nearestMainRoad: nearestMainRoad.trim() || null,
            nearestBusStop: nearestBusStop.trim() || null,
            approxWalkTime: approxWalkTime || null,
            twoWheelerParking: twoWheelerParking || null,
            shortStayAvailable,
            shortStayDailyAvailable: shortStayAvailable ? shortStayDailyAvailable : false,
            shortStayWeeklyAvailable: shortStayAvailable ? shortStayWeeklyAvailable : false,
            shortStayDailyPrice: resolvedShortStayDailyPrice,
            shortStayWeeklyPrice: resolvedShortStayWeeklyPrice,
            shortStayMinimumNights: resolvedShortStayMinNights,
            shortStayNotes: resolvedShortStayNotes,
            entranceCctv,
            securityGuard,
            streetLighting,
            secureEntrance,
            drinkingWaterSource,
            waterloggingStatus,
            waterloggingNotes: resolvedWaterloggingNotes,
            foodCharge: createPayload.foodCharge,
            foodIncluded: createPayload.foodIncluded,
            electricityCharge: createPayload.electricityCharge,
            electricityIncluded: createPayload.electricityIncluded,
            maintenanceCharge: createPayload.maintenanceCharge,
            maintenanceIncluded: createPayload.maintenanceIncluded,
            otherMonthlyCharge: createPayload.otherMonthlyCharge,
            otherChargeLabel: createPayload.otherChargeLabel,
          })
        : await addProperty(createPayload);
      if (res.ok) {
        router.push("/owner/properties");
      } else {
        setError(res.error ?? "Could not save property. Please check your entries.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Progress bar */}
      <ol className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">
        {STEP_KEYS.map((labelKey, idx) => {
          const done = idx < step;
          const active = idx === step;
          return (
            <li key={labelKey} className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => idx <= step && setStep(idx)}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-primary-subtle text-primary"
                    : done
                      ? "border-success-border bg-success-subtle text-success"
                      : "border-border bg-background text-muted-foreground"
                )}
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold">
                  {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                </span>
                <span>{t(labelKey)}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="rounded-xl border border-border bg-card p-6 space-y-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-lg font-semibold text-foreground">{t(STEP_KEYS[step])}</h2>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-xs font-medium text-danger">
            {error}
          </p>
        )}

        {/* Step 1: Basics */}
        {step === 0 && (
          <div className="space-y-4">
            <Input
              label="Property name"
              placeholder="e.g. Sri Vignesh Student Residency"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <div className="space-y-4">
              <fieldset className="space-y-2">
                <legend className="block text-sm font-medium text-foreground">
                  Who can stay? <span className="text-danger">*</span>
                </legend>
                <div className="grid grid-cols-3 gap-2.5">
                  {([
                    { value: "Boys", label: "Boys" },
                    { value: "Girls", label: "Girls" },
                    { value: "Unisex", label: "Mixed" },
                  ] as const).map((opt) => {
                    const selected = gender === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={cn(
                          "flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium cursor-pointer transition-colors",
                          selected
                            ? "border-primary bg-primary-subtle text-primary"
                            : "border-input bg-background text-foreground hover:bg-surface"
                        )}
                      >
                        <input
                          type="radio"
                          name="who-can-stay"
                          value={opt.value}
                          checked={selected}
                          onChange={() => {
                            setGender(opt.value);
                            setError("");
                          }}
                          className="accent-primary"
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <Select label="Accommodation Type" value={type} onChange={(e) => setType(e.target.value as AccommodationType)}>
                <option value="PG">PG</option>
                <option value="Hostel">Hostel</option>
                <option value="Private Room">Private Room</option>
                <option value="Shared Room">Shared Room</option>
              </Select>
            </div>
            <Textarea
              label="Description"
              placeholder="Describe the neighborhood, food style, quiet hours, and distance to main bus stops or colleges."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              hint={`${description.trim().length} characters (minimum ${MIN_PROPERTY_DESCRIPTION_LENGTH})`}
              required
            />
          </div>
        )}

        {/* Step 2: Location */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Area / Locality" value={area} onChange={(e) => handleAreaChange(e.target.value)}>
                {locations.filter((l) => l.active).map((loc) => (
                  <option key={loc.id} value={loc.name}>
                    {loc.name}
                  </option>
                ))}
              </Select>
              <Input label="Pincode" inputMode="numeric" maxLength={6} value={pincode} onChange={(e) => setPincode(e.target.value)} required />
            </div>

            <Input
              label="Address / Nearby Landmark"
              placeholder="e.g. 24, GV Residency Cross Street, near PSG Tech gate"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />

            <div className="rounded-xl border border-border bg-surface/60 p-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-foreground">Map Pin Location</p>
                  <p className="text-xs text-muted-foreground">
                    Drop the pin at your building entrance — no need to know latitude or longitude.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={() => setPickerOpen(true)}
                  className="flex-1 gap-1.5"
                >
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  Choose Location on Map
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  loading={gpsBusy}
                  disabled={gpsBusy}
                  onClick={handleUseCurrentLocation}
                  className="flex-1 gap-1.5"
                >
                  <LocateFixed className="h-4 w-4 text-primary" aria-hidden="true" />
                  {gpsBusy ? "Detecting..." : "Use My Current Location"}
                </Button>
              </div>

              {gpsNotice && (
                <p
                  role={gpsNotice.type === "error" ? "alert" : "status"}
                  className={
                    gpsNotice.type === "error"
                      ? "rounded-lg border border-warning-border bg-warning-subtle px-3 py-2 text-xs text-warning"
                      : "rounded-lg border border-primary-border bg-primary-subtle px-3 py-2 text-xs text-primary"
                  }
                >
                  {gpsNotice.text}
                </p>
              )}

              <div
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs",
                  locationSource === "unconfirmed"
                    ? "border-border bg-background text-muted-foreground"
                    : "border-success-border bg-success-subtle text-success"
                )}
              >
                {locationSource === "unconfirmed" ? (
                  <>
                    <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>
                      Defaulted to <strong className="text-foreground">{area}</strong>. Tap{" "}
                      <strong className="text-foreground">Choose Location on Map</strong> to set your exact pin.
                    </span>
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="font-medium">
                      Location selected — {locationLabel || area}
                      {address.trim() ? ` · ${address.trim()}` : ""}
                      {locationSource === "area" ? " (tap map to fine-tune)" : ""}
                    </span>
                  </>
                )}
              </div>
            </div>

            {pickerOpen && (
              <LocationPickerModal
                open={pickerOpen}
                onClose={() => setPickerOpen(false)}
                initialCoords={coords}
                areaName={locationLabel || area}
                locations={locations}
                onConfirm={handleConfirmMapLocation}
              />
            )}

            {/* Commute Reality (optional, separate from map pin) */}
            <div className="border-t border-border pt-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Getting Around (Optional)</h3>
                <p className="text-xs text-muted-foreground">
                  Share practical daily commute notes for newcomers arriving in Coimbatore.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Nearest main road"
                  placeholder="e.g. Avinashi Road, Sathy Road, Trichy Road"
                  maxLength={100}
                  value={nearestMainRoad}
                  onChange={(e) => setNearestMainRoad(e.target.value)}
                />
                <Input
                  label="Nearest bus stop / landmark"
                  placeholder="e.g. Peelamedu Signal Bus Stop"
                  maxLength={120}
                  value={nearestBusStop}
                  onChange={(e) => setNearestBusStop(e.target.value)}
                />
                <Select
                  label="Approx. walking time to stop / road"
                  value={approxWalkTime}
                  onChange={(e) => setApproxWalkTime(e.target.value as ApproxWalkTime | "")}
                >
                  <option value="">Not specified</option>
                  {APPROX_WALK_TIMES.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
                <Select
                  label="Two-wheeler parking"
                  value={twoWheelerParking}
                  onChange={(e) => setTwoWheelerParking(e.target.value as TwoWheelerParking | "")}
                >
                  <option value="">Not specified</option>
                  {TWO_WHEELER_PARKING_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Rooms & Pricing */}
        {step === 2 && (
          <div className="space-y-4">
            {rooms.map((room, idx) => (
              <div key={room.id} className="rounded-xl border border-border bg-surface/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Room option {idx + 1}
                  </p>
                  {rooms.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRoom(room.id)}
                      className="inline-flex items-center gap-1 text-xs text-danger hover:underline cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Label"
                    value={room.label}
                    onChange={(e) => updateRoom(room.id, { label: e.target.value })}
                  />
                  <Select
                    label="Sharing"
                    value={room.sharing}
                    onChange={(e) => updateRoom(room.id, { sharing: Number(e.target.value) as Room["sharing"] })}
                  >
                    <option value={1}>Single (1)</option>
                    <option value={2}>Double (2)</option>
                    <option value={3}>Triple (3)</option>
                    <option value={4}>4+ sharing</option>
                  </Select>
                  <Input
                    type="number"
                    label="Monthly Rent (₹)"
                    value={room.monthlyRent}
                    onChange={(e) => updateRoom(room.id, { monthlyRent: Number(e.target.value) })}
                  />
                  <Input
                    type="number"
                    label="Security Deposit (₹)"
                    value={room.deposit}
                    onChange={(e) => updateRoom(room.id, { deposit: Number(e.target.value) })}
                  />
                  <Input
                    type="number"
                    label="Total Beds"
                    value={room.totalBeds}
                    onChange={(e) => updateRoom(room.id, { totalBeds: Number(e.target.value) })}
                  />
                  <Input
                    type="number"
                    label="Available Beds"
                    value={room.availableBeds}
                    onChange={(e) => updateRoom(room.id, { availableBeds: Number(e.target.value) })}
                  />
                </div>
                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={room.attachedBathroom}
                      onChange={(e) => updateRoom(room.id, { attachedBathroom: e.target.checked })}
                      className="accent-primary"
                    />
                    Attached bathroom
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={room.ac}
                      onChange={(e) => updateRoom(room.id, { ac: e.target.checked })}
                      className="accent-primary"
                    />
                    AC room
                  </label>
                </div>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={addRoomRow}>
              <Plus className="h-4 w-4" /> Add another room option
            </Button>
          </div>
        )}

        {/* Step 4: Languages & Food */}
        {step === 3 && (
          <div className="space-y-6">
            <fieldset className="space-y-2.5">
              <legend className="text-sm font-semibold text-foreground">
                Languages spoken by owner / warden{" "}
                {!existingProperty && <span className="text-danger">*</span>}
              </legend>
              <p className="text-xs text-muted-foreground">
                Helps out-of-state students know they can communicate comfortably.
              </p>
              <div className="flex flex-wrap gap-2">
                {SPOKEN_LANGUAGES.map((lang) => {
                  const selected = languagesSpoken.includes(lang.value);
                  return (
                    <button
                      key={lang.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleLanguage(lang.value)}
                      className={cn(
                        "min-h-[40px] rounded-full border px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer",
                        selected
                          ? "border-primary bg-primary-subtle text-primary"
                          : "border-input bg-background text-foreground hover:bg-surface"
                      )}
                    >
                      {lang.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="border-t border-border pt-5 space-y-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold text-foreground">Food availability</legend>
                <p className="text-xs text-muted-foreground">
                  Specify whether meals are provided at the property.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {([
                    { value: "yes", label: "Yes, food provided" },
                    { value: "no", label: "Food not provided" },
                    { value: "", label: "Not specified" },
                  ] as const).map((opt) => {
                    const selected = foodAvailableState === opt.value;
                    return (
                      <label
                        key={opt.label}
                        className={cn(
                          "flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium cursor-pointer transition-colors",
                          selected
                            ? "border-primary bg-primary-subtle text-primary"
                            : "border-input bg-background text-foreground hover:bg-surface"
                        )}
                      >
                        <input
                          type="radio"
                          name="food-available"
                          value={opt.value}
                          checked={selected}
                          onChange={() => handleFoodAvailableChange(opt.value)}
                          className="accent-primary"
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {foodAvailableState === "yes" && (
                <div className="space-y-4 rounded-xl border border-border bg-surface/60 p-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-foreground">Food style</p>
                    <div className="flex flex-wrap gap-2">
                      {FOOD_TYPES.map((opt) => {
                        const selected = foodTypes.includes(opt.value);
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleFoodType(opt.value)}
                            className={cn(
                              "min-h-[36px] rounded-full border px-3.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                              selected
                                ? "border-primary bg-primary-subtle text-primary"
                                : "border-input bg-background text-foreground hover:bg-surface"
                            )}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-foreground">Dietary options</p>
                    <div className="flex flex-wrap gap-2">
                      {DIETARY_OPTIONS.map((opt) => {
                        const selected = dietaryOptions.includes(opt.value);
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleDietary(opt.value)}
                            className={cn(
                              "min-h-[36px] rounded-full border px-3.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                              selected
                                ? "border-primary bg-primary-subtle text-primary"
                                : "border-input bg-background text-foreground hover:bg-surface"
                            )}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-border pt-3 space-y-2">
                    <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={foodIncluded}
                        onChange={(e) => setFoodIncluded(e.target.checked)}
                        className="h-4 w-4 accent-primary"
                      />
                      Food included in monthly rent
                    </label>
                    {!foodIncluded && (
                      <Input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        label="Food charge (₹/mo, optional)"
                        placeholder="Not specified"
                        value={foodCharge}
                        onChange={(e) => setFoodCharge(e.target.value)}
                      />
                    )}
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <Select
                  label="Self cooking allowed"
                  value={selfCookingAllowed}
                  onChange={(e) => setSelfCookingAllowed(e.target.value as "" | "yes" | "no")}
                >
                  <option value="">Not specified</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </Select>
                <Select
                  label="Kitchen available"
                  value={kitchenAvailable}
                  onChange={(e) => setKitchenAvailable(e.target.value as "" | "yes" | "no")}
                >
                  <option value="">Not specified</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </Select>
              </div>
            </div>
          </div>
        )}

        {/* Step 5: House Rules, Facilities & Extra Monthly Charges */}
        {step === 4 && (
          <div className="space-y-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">House Rules</h3>
                <p className="text-xs text-muted-foreground">
                  Clear expectations reduce misunderstandings before students visit.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Gate closing / Curfew"
                  value={curfewPreset}
                  onChange={(e) => {
                    setCurfewPreset(e.target.value);
                    if (e.target.value !== "CUSTOM") setCustomCurfewTime("");
                    setError("");
                  }}
                >
                  <option value="">Not specified</option>
                  {CURFEW_PRESETS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                  <option value="CUSTOM">Custom time</option>
                </Select>
                {curfewPreset === "CUSTOM" && (
                  <Input
                    label="Custom curfew time"
                    placeholder="e.g. 9:30 PM"
                    value={customCurfewTime}
                    onChange={(e) => setCustomCurfewTime(e.target.value)}
                    hint="Format: H:MM AM or H:MM PM"
                  />
                )}
                <Select
                  label="Visitor policy"
                  value={visitorPolicy}
                  onChange={(e) => {
                    const next = e.target.value as VisitorPolicy | "";
                    setVisitorPolicy(next);
                    if (next !== "ALLOWED_UNTIL") setVisitorTime("");
                    setError("");
                  }}
                >
                  <option value="">Not specified</option>
                  {VISITOR_POLICIES.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
                {visitorPolicy === "ALLOWED_UNTIL" && (
                  <Input
                    label="Visitors allowed until"
                    placeholder="e.g. 8:00 PM"
                    value={visitorTime}
                    onChange={(e) => setVisitorTime(e.target.value)}
                    hint="Format: H:MM AM or H:MM PM"
                    required
                  />
                )}
                <Input
                  type="number"
                  min={0}
                  max={180}
                  inputMode="numeric"
                  label="Notice period (days)"
                  value={noticePeriodDays}
                  onChange={(e) => setNoticePeriodDays(e.target.value)}
                  hint="0 to 180 days prior notice before vacating"
                />
                <Select
                  label="Power backup"
                  value={powerBackup}
                  onChange={(e) => setPowerBackup(e.target.value as PowerBackupOption | "")}
                >
                  <option value="">Not specified</option>
                  {POWER_BACKUP_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-foreground">Laundry options</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {LAUNDRY_OPTIONS.map((opt) => {
                    const checked = laundryOptions.includes(opt.value);
                    return (
                      <label
                        key={opt.value}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs font-medium cursor-pointer transition-colors",
                          checked ? "border-primary bg-primary-subtle text-primary" : "border-border hover:bg-surface"
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleLaundry(opt.value)}
                          className="h-4 w-4 accent-primary"
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="border-t border-border pt-5 space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Facilities</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {FACILITIES.map((f) => {
                  const checked = facilities.includes(f.key);
                  return (
                    <label
                      key={f.key}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg border px-3 py-3 text-sm font-medium cursor-pointer transition-colors",
                        checked ? "border-primary bg-primary-subtle text-primary" : "border-border hover:bg-surface"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleFacility(f.key)}
                        className="h-4 w-4 accent-primary"
                      />
                      <span>{f.shortLabel}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-border pt-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Additional Monthly Charges (Optional)</h3>
                <p className="text-xs text-muted-foreground">Leave blank to show &ldquo;Not specified&rdquo; publicly. Never enter estimated placeholders.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-border p-3 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-medium">
                    <input type="checkbox" checked={electricityIncluded} onChange={(e) => setElectricityIncluded(e.target.checked)} className="accent-primary" />
                    Electricity included in rent
                  </label>
                  {!electricityIncluded && (
                    <Input type="number" min={0} inputMode="numeric" label="Electricity (₹/mo)" placeholder="Not specified" value={electricityCharge} onChange={(e) => setElectricityCharge(e.target.value)} />
                  )}
                </div>
                <div className="rounded-lg border border-border p-3 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-medium">
                    <input type="checkbox" checked={maintenanceIncluded} onChange={(e) => setMaintenanceIncluded(e.target.checked)} className="accent-primary" />
                    Maintenance included in rent
                  </label>
                  {!maintenanceIncluded && (
                    <Input type="number" min={0} inputMode="numeric" label="Maintenance (₹/mo)" placeholder="Not specified" value={maintenanceCharge} onChange={(e) => setMaintenanceCharge(e.target.value)} />
                  )}
                </div>
                <div className="rounded-lg border border-border p-3 space-y-2 sm:col-span-2 sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0">
                  <Input label="Other charge label" placeholder="e.g. Water / Wi-Fi" value={otherChargeLabel} onChange={(e) => setOtherChargeLabel(e.target.value)} />
                  <Input type="number" min={0} inputMode="numeric" label="Amount (₹/mo)" placeholder="Not specified" value={otherMonthlyCharge} onChange={(e) => setOtherMonthlyCharge(e.target.value)} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 6: Short-Stay & Safety */}
        {step === 5 && (
          <div className="space-y-6">
            {/* Short-Stay / Parent Visit Mode */}
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">{t("shortStay.title")}</h3>
                <p className="text-xs text-muted-foreground">{t("shortStay.helper")}</p>
              </div>
              <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface/60 px-4 py-3 cursor-pointer">
                <span className="text-sm font-medium text-foreground">{t("shortStay.toggleLabel")}</span>
                <input
                  type="checkbox"
                  checked={shortStayAvailable}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setShortStayAvailable(checked);
                    if (!checked) {
                      setShortStayDailyAvailable(false);
                      setShortStayWeeklyAvailable(false);
                      setShortStayDailyPrice("");
                      setShortStayWeeklyPrice("");
                      setShortStayMinimumNights("");
                      setShortStayNotes("");
                    }
                    setError("");
                  }}
                  className="h-4 w-4 accent-primary"
                />
              </label>

              {shortStayAvailable && (
                <div className="space-y-4 rounded-xl border border-border bg-surface/60 p-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-foreground">{t("shortStay.optionsLabel")}</p>
                    <div className="flex flex-wrap gap-3">
                      <label className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={shortStayDailyAvailable}
                          onChange={(e) => {
                            setShortStayDailyAvailable(e.target.checked);
                            if (!e.target.checked) setShortStayDailyPrice("");
                            setError("");
                          }}
                          className="h-4 w-4 accent-primary"
                        />
                        {t("shortStay.dailyOption")}
                      </label>
                      <label className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={shortStayWeeklyAvailable}
                          onChange={(e) => {
                            setShortStayWeeklyAvailable(e.target.checked);
                            if (!e.target.checked) setShortStayWeeklyPrice("");
                            setError("");
                          }}
                          className="h-4 w-4 accent-primary"
                        />
                        {t("shortStay.weeklyOption")}
                      </label>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {shortStayDailyAvailable && (
                      <Input
                        type="number"
                        min={100}
                        max={50000}
                        inputMode="numeric"
                        label={t("shortStay.dailyPrice")}
                        placeholder="e.g. 500"
                        value={shortStayDailyPrice}
                        onChange={(e) => {
                          setShortStayDailyPrice(e.target.value);
                          setError("");
                        }}
                        required
                      />
                    )}
                    {shortStayWeeklyAvailable && (
                      <Input
                        type="number"
                        min={500}
                        max={200000}
                        inputMode="numeric"
                        label={t("shortStay.weeklyPrice")}
                        placeholder="e.g. 2500"
                        value={shortStayWeeklyPrice}
                        onChange={(e) => {
                          setShortStayWeeklyPrice(e.target.value);
                          setError("");
                        }}
                        required
                      />
                    )}
                    <Input
                      type="number"
                      min={1}
                      max={30}
                      inputMode="numeric"
                      label={t("shortStay.minStay")}
                      placeholder="e.g. 2"
                      value={shortStayMinimumNights}
                      onChange={(e) => {
                        setShortStayMinimumNights(e.target.value);
                        setError("");
                      }}
                    />
                  </div>

                  <Textarea
                    label={t("shortStay.notesLabel")}
                    placeholder={t("shortStay.notesPlaceholder")}
                    maxLength={300}
                    value={shortStayNotes}
                    onChange={(e) => {
                      setShortStayNotes(e.target.value);
                      setError("");
                    }}
                  />
                </div>
              )}
            </div>

            {/* Safety & Local Reality */}
            <div className="border-t border-border pt-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">{t("safety.title")}</h3>
                <p className="text-xs text-muted-foreground">{t("safety.helper")}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label={t("safety.cctv")}
                  value={entranceCctv}
                  onChange={(e) => setEntranceCctv(e.target.value as YesNoNotProvided)}
                >
                  <option value="NOT_PROVIDED">{t("safety.notProvided")}</option>
                  <option value="YES">{t("safety.yes")}</option>
                  <option value="NO">{t("safety.no")}</option>
                </Select>
                <Select
                  label={t("safety.guard")}
                  value={securityGuard}
                  onChange={(e) => setSecurityGuard(e.target.value as YesNoNotProvided)}
                >
                  <option value="NOT_PROVIDED">{t("safety.notProvided")}</option>
                  <option value="YES">{t("safety.yes")}</option>
                  <option value="NO">{t("safety.no")}</option>
                </Select>
                <Select
                  label={t("safety.streetLighting")}
                  value={streetLighting}
                  onChange={(e) => setStreetLighting(e.target.value as StreetLightingStatus)}
                >
                  <option value="NOT_PROVIDED">{t("safety.notProvided")}</option>
                  <option value="GOOD">{t("safety.good")}</option>
                  <option value="LIMITED">{t("safety.limited")}</option>
                </Select>
                <Select
                  label={t("safety.secureEntrance")}
                  value={secureEntrance}
                  onChange={(e) => setSecureEntrance(e.target.value as YesNoNotProvided)}
                >
                  <option value="NOT_PROVIDED">{t("safety.notProvided")}</option>
                  <option value="YES">{t("safety.yes")}</option>
                  <option value="NO">{t("safety.no")}</option>
                </Select>
                <Select
                  label={t("safety.waterSource")}
                  value={drinkingWaterSource}
                  onChange={(e) => setDrinkingWaterSource(e.target.value as DrinkingWaterSource)}
                >
                  <option value="NOT_PROVIDED">{t("safety.notProvided")}</option>
                  <option value="RO">{t("safety.waterRO")}</option>
                  <option value="CORPORATION_WATER">{t("safety.waterCorp")}</option>
                  <option value="BOREWELL">{t("safety.waterBorewell")}</option>
                  <option value="RO_AND_CORPORATION">{t("safety.waterROCorp")}</option>
                  <option value="OTHER">{t("safety.waterOther")}</option>
                </Select>
                <Select
                  label={t("safety.waterlogging")}
                  value={waterloggingStatus}
                  onChange={(e) => setWaterloggingStatus(e.target.value as WaterloggingStatus)}
                >
                  <option value="NOT_PROVIDED">{t("safety.notProvided")}</option>
                  <option value="NO_KNOWN_ISSUE">{t("safety.wlNone")}</option>
                  <option value="OCCASIONAL">{t("safety.wlOccasional")}</option>
                  <option value="REPORTED">{t("safety.wlReported")}</option>
                </Select>
              </div>
              <Textarea
                label={t("safety.waterloggingNote")}
                placeholder={t("safety.waterloggingNotePlaceholder")}
                maxLength={300}
                value={waterloggingNotes}
                onChange={(e) => {
                  setWaterloggingNotes(e.target.value);
                  setError("");
                }}
                hint={t("safety.ownerProvided")}
              />
            </div>
          </div>
        )}

        {/* Step 7: Real Property Photos */}
        {step === 6 && (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                Upload real photos of your rooms, exterior, and common areas (JPEG, PNG, or WebP, max 5 MB each).
              </p>
              <label className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-background px-3 text-xs font-semibold text-foreground hover:border-primary hover:text-primary cursor-pointer">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {uploading ? "Uploading..." : "Upload Photos"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={uploading}
                  onChange={(e) => void handleFileUpload(e)}
                  className="sr-only"
                />
              </label>
            </div>

            {uploadError && (
              <p role="alert" className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-xs font-medium text-danger">
                {uploadError}
              </p>
            )}

            {images.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-strong bg-surface px-6 py-10 text-center space-y-1">
                <p className="text-sm font-semibold text-foreground">No photos uploaded yet</p>
                <p className="text-xs text-muted-foreground">
                  Upload genuine photos of your property. Listings without photos will display &ldquo;No property image available&rdquo;.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {images.map((img) => (
                  <div
                    key={img.id}
                    className={cn(
                      "overflow-hidden rounded-xl border-2 transition-colors",
                      img.isPrimary ? "border-primary" : "border-border"
                    )}
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-muted">
                      <PropertyImage src={img.url} alt={img.alt} />
                    </div>
                    <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] bg-background">
                      <button
                        type="button"
                        onClick={() => setPrimaryImage(img.id)}
                        className="inline-flex items-center gap-1 font-medium cursor-pointer"
                      >
                        <Star
                          className={cn(
                            "h-3.5 w-3.5",
                            img.isPrimary ? "fill-amber-500 text-amber-500" : "text-muted-foreground"
                          )}
                        />
                        {img.isPrimary ? "Cover" : "Set cover"}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImage(img.id)}
                        aria-label="Remove photo"
                        className="text-muted-foreground hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step 8: Review */}
        {step === 7 && (() => {
          const previewFood = getPropertyFoodSummary({
            foodAvailable:
              foodAvailableState === "yes" ? true : foodAvailableState === "no" ? false : null,
            foodTypes,
            dietaryOptions,
            selfCookingAllowed:
              selfCookingAllowed === "yes" ? true : selfCookingAllowed === "no" ? false : null,
            kitchenAvailable:
              kitchenAvailable === "yes" ? true : kitchenAvailable === "no" ? false : null,
          });
          const previewHouse = getHouseRuleRows({
            curfewTime:
              curfewPreset === "CUSTOM" ? customCurfewTime : curfewPreset || null,
            visitorPolicy: visitorPolicy || null,
            visitorTime: visitorPolicy === "ALLOWED_UNTIL" ? visitorTime : null,
            noticePeriodDays: Number.isInteger(Number(noticePeriodDays))
              ? Number(noticePeriodDays)
              : 30,
            laundryOptions,
            powerBackup: powerBackup || null,
          });
          const previewCommute = getCommuteRows({
            nearestMainRoad: nearestMainRoad.trim() || null,
            nearestBusStop: nearestBusStop.trim() || null,
            approxWalkTime: approxWalkTime || null,
            twoWheelerParking: twoWheelerParking || null,
          });
          return (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {gender && <AccommodationBadge gender={gender} type={type} size="md" />}
                  <Badge variant="warning">Pending Verification after publish</Badge>
                </div>
                <h3 className="text-xl font-semibold text-foreground">{name || "Untitled Property"}</h3>
                <p className="text-sm text-secondary-text">
                  {address}, {area}, Coimbatore — {pincode}
                </p>
                <p className="text-sm text-muted-foreground">{description}</p>
                <div className="border-t border-border pt-3 grid gap-2 sm:grid-cols-2 text-xs">
                  {rooms.map((r) => (
                    <div key={r.id} className="flex justify-between rounded bg-background px-3 py-2 border border-border">
                      <span className="font-medium">{r.label}</span>
                      <span className="font-semibold">{formatINR(r.monthlyRent)}/mo · {r.availableBeds} open</span>
                    </div>
                  ))}
                </div>
                <div className="grid gap-2 border-t border-border pt-3 text-xs sm:grid-cols-2">
                  <div>
                    <span className="font-semibold text-foreground">Languages: </span>
                    <span className="text-secondary-text">
                      {languagesSpoken.length > 0
                        ? languagesSpoken.map((c) => SPOKEN_LANGUAGE_LABELS[c]).join(", ")
                        : "Not specified"}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-foreground">Food: </span>
                    <span className="text-secondary-text">
                      {previewFood.foodAvailable === false
                        ? "Not provided"
                        : previewFood.foodAvailable === true
                          ? ["Provided", ...previewFood.foodTypes, ...previewFood.dietaryOptions].join(" · ")
                          : "Not specified"}
                      {previewFood.selfCookingAllowed === true ? " · Self cooking" : ""}
                    </span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="font-semibold text-foreground">House Rules: </span>
                    <span className="text-secondary-text">
                      {previewHouse.map((r) => `${r.label}: ${r.value}`).join(" · ")}
                    </span>
                  </div>
                  {previewCommute.length > 0 && (
                    <div className="sm:col-span-2">
                      <span className="font-semibold text-foreground">Getting Around: </span>
                      <span className="text-secondary-text">
                        {previewCommute.map((r) => `${r.label}: ${r.value}`).join(" · ")}
                      </span>
                    </div>
                  )}
                  <div>
                    <span className="font-semibold text-foreground">{t("shortStay.title")}: </span>
                    <span className="text-secondary-text">
                      {hasShortStayInfo({
                        shortStayAvailable,
                        shortStayDailyAvailable,
                        shortStayWeeklyAvailable,
                        shortStayDailyPrice:
                          shortStayDailyPrice.trim() ? Math.round(Number(shortStayDailyPrice)) : null,
                        shortStayWeeklyPrice:
                          shortStayWeeklyPrice.trim() ? Math.round(Number(shortStayWeeklyPrice)) : null,
                      })
                        ? [
                            shortStayDailyAvailable && shortStayDailyPrice.trim()
                              ? `₹${Math.round(Number(shortStayDailyPrice)).toLocaleString("en-IN")}/day`
                              : null,
                            shortStayWeeklyAvailable && shortStayWeeklyPrice.trim()
                              ? `₹${Math.round(Number(shortStayWeeklyPrice)).toLocaleString("en-IN")}/week`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : t("shortStay.notAvailable")}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-foreground">{t("safety.title")}: </span>
                    <span className="text-secondary-text">
                      {hasSafetyInfo({
                        entranceCctv,
                        securityGuard,
                        streetLighting,
                        secureEntrance,
                        drinkingWaterSource,
                        waterloggingStatus,
                      })
                        ? t("safety.ownerProvided")
                        : t("safety.notProvided")}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  {facilities.length} {facilities.length === 1 ? "facility" : "facilities"} selected ·{" "}
                  {images.length} {images.length === 1 ? "photo" : "photos"} attached
                </p>
              </div>
            </div>
          );
        })()}

        {/* Stepper actions */}
        <div className="flex items-center justify-between border-t border-border pt-5">
          <Button
            variant="outline"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
          >
            <ChevronLeft className="h-4 w-4" /> {t("common.back")}
          </Button>
          {step < STEP_KEYS.length - 1 ? (
            <Button onClick={nextStep}>
              {t("common.continue")} <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={() => void handlePublish()} loading={saving} disabled={saving}>
              {saving ? t("common.saving") : existingProperty ? t("owner.saveChanges") : t("owner.submitForVerification")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
