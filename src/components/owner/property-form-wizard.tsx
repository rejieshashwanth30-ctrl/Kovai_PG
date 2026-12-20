"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Star,
  MapPin,
} from "lucide-react";
import type {
  AccommodationType,
  FacilityKey,
  GenderPreference,
  Property,
  PropertyImage as PropertyImageType,
  Room,
} from "@/types/domain";
import { DEMO_COLLEGES } from "@/data/locations";
import { FACILITIES } from "@/data/facilities";
import { useMarketplace } from "@/context/marketplace-context";
import { haversineKm } from "@/lib/distance";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AccommodationBadge, toGenderCategoryCode } from "@/components/property/accommodation-badge";
import { PropertyImage } from "@/components/ui/property-image";
import { cn, formatINR } from "@/lib/utils";

const STEPS = [
  "Property Basics",
  "Location",
  "Rooms & Pricing",
  "Facilities",
  "Photos",
  "Review & Publish",
];

const SAMPLE_PHOTOS = [
  { url: "/images/room-double-1.jpg", alt: "Double sharing bedroom", category: "room" as const },
  { url: "/images/room-single-1.jpg", alt: "Single room with study desk", category: "room" as const },
  { url: "/images/room-double-2.jpg", alt: "Bright twin room", category: "room" as const },
  { url: "/images/exterior-1.jpg", alt: "Building facade", category: "exterior" as const },
  { url: "/images/common-study.jpg", alt: "Study area", category: "common" as const },
  { url: "/images/common-dining.jpg", alt: "Dining hall", category: "common" as const },
  { url: "/images/bathroom-clean.jpg", alt: "Attached bathroom", category: "bathroom" as const },
];

export function PropertyFormWizard({ existingProperty }: { existingProperty?: Property }) {
  const router = useRouter();
  const { locations, currentOwner, addProperty, updateProperty } = useMarketplace();
  const owner = currentOwner;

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

  // Step 2
  const [address, setAddress] = useState(existingProperty?.location.address ?? "");
  const [area, setArea] = useState(existingProperty?.location.area ?? "Peelamedu");
  const [pincode, setPincode] = useState(existingProperty?.location.pincode ?? "641004");
  const [lat, setLat] = useState(String(existingProperty?.location.coordinates.lat ?? 11.0282));
  const [lng, setLng] = useState(String(existingProperty?.location.coordinates.lng ?? 77.0029));

  // Step 3
  const [rooms, setRooms] = useState<Room[]>(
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

  // Step 4
  const [facilities, setFacilities] = useState<FacilityKey[]>(
    existingProperty?.facilities ?? ["wifi", "food", "cctv", "power_backup"]
  );

  // Step 5
  const [images, setImages] = useState<PropertyImageType[]>(
    existingProperty?.images ?? [
      { id: "p-img-1", ...SAMPLE_PHOTOS[0], isPrimary: true },
      { id: "p-img-2", ...SAMPLE_PHOTOS[3], isPrimary: false },
    ]
  );

  function handleAreaChange(nextArea: string) {
    setArea(nextArea);
    const match = locations.find((l) => l.name === nextArea);
    if (match) {
      setPincode(match.pincode);
      setLat(String(match.coordinates.lat));
      setLng(String(match.coordinates.lng));
    }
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

  function toggleSamplePhoto(photo: (typeof SAMPLE_PHOTOS)[number]) {
    const exists = images.find((i) => i.url === photo.url);
    if (exists) {
      if (images.length === 1) return;
      const next = images.filter((i) => i.url !== photo.url);
      if (!next.some((i) => i.isPrimary)) next[0].isPrimary = true;
      setImages(next);
    } else {
      setImages((prev) => [
        ...prev,
        { id: `img-${Date.now()}`, ...photo, isPrimary: prev.length === 0 },
      ]);
    }
  }

  function setPrimaryImage(id: string) {
    setImages((prev) => prev.map((img) => ({ ...img, isPrimary: img.id === id })));
  }

  function validateStep(): boolean {
    setError("");
    if (step === 0 && (!name.trim() || !description.trim())) {
      setError("Enter a property name and short description.");
      return false;
    }
    if (step === 0 && !gender) {
      setError("Please select who this accommodation is for.");
      return false;
    }
    if (step === 1 && (!address.trim() || !area || !pincode.trim())) {
      setError("Complete the address, locality, and pincode.");
      return false;
    }
    if (step === 2 && rooms.some((r) => r.monthlyRent <= 0 || !r.label.trim())) {
      setError("Each room option must have a label and valid monthly rent.");
      return false;
    }
    return true;
  }

  function nextStep() {
    if (!validateStep()) return;
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  }

  async function handlePublish() {
    if (saving) return;
    if (!name.trim()) {
      setStep(0);
      setError("Enter a property name before publishing.");
      return;
    }
    if (!gender) {
      setStep(0);
      setError("Please select who this accommodation is for.");
      return;
    }

    const coords = { lat: Number(lat) || 11.0282, lng: Number(lng) || 77.0029 };
    const nearbyColleges = DEMO_COLLEGES.map((c) => ({
      collegeId: c.id,
      collegeName: c.name,
      shortName: c.shortName,
      distanceKm: haversineKm(coords, c.coordinates),
    }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 4);

    const totalBeds = rooms.reduce((sum, r) => sum + r.totalBeds, 0);
    const availableBeds = rooms.reduce((sum, r) => sum + r.availableBeds, 0);
    const availabilityStatus = availableBeds === 0 ? "full" : availableBeds <= 2 ? "limited" : "available";

    const parseCharge = (raw: string, included: boolean) => {
      if (included) return 0;
      const trimmed = raw.trim();
      if (!trimmed) return null;
      const n = Number(trimmed);
      return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
    };

    const payload = {
      name: name.trim(),
      type,
      gender,
      genderCategory: toGenderCategoryCode(gender),
      description: description.trim(),
      highlights: existingProperty?.highlights ?? ["Direct owner listing with zero brokerage"],
      houseRules: existingProperty?.houseRules ?? ["30 days prior notice before vacating"],
      noticePeriodDays: existingProperty?.noticePeriodDays ?? 30,
      foodCharge: parseCharge(foodCharge, foodIncluded),
      foodIncluded,
      electricityCharge: parseCharge(electricityCharge, electricityIncluded),
      electricityIncluded,
      maintenanceCharge: parseCharge(maintenanceCharge, maintenanceIncluded),
      maintenanceIncluded,
      otherMonthlyCharge: otherMonthlyCharge.trim() ? parseCharge(otherMonthlyCharge, false) : null,
      otherChargeLabel: otherChargeLabel.trim() || null,
      location: {
        address: address.trim(),
        area,
        city: "Coimbatore",
        state: "Tamil Nadu",
        pincode: pincode.trim(),
        coordinates: coords,
      },
      nearbyColleges,
      rooms,
      facilities,
      images,
      availability: {
        totalBeds,
        availableBeds,
        status: availabilityStatus as "available" | "limited" | "full",
        lastUpdatedAt: new Date().toISOString(),
        updatedBy: "owner" as const,
      },
      ownerId: owner.id,
      verificationStatus: existingProperty?.verificationStatus ?? ("pending" as const),
      listingStatus: existingProperty?.listingStatus ?? ("active" as const),
      isNew: !existingProperty,
    };

    setSaving(true);
    setError("");
    try {
      const res = existingProperty
        ? await updateProperty(existingProperty.id, payload)
        : await addProperty(payload);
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
        {STEPS.map((label, idx) => {
          const done = idx < step;
          const active = idx === step;
          return (
            <li key={label} className="flex items-center gap-2 shrink-0">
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
                <span>{label}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="rounded-xl border border-border bg-card p-6 space-y-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-lg font-semibold text-foreground">{STEPS[step]}</h2>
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
              required
            />
          </div>
        )}

        {/* Step 2: Location */}
        {step === 1 && (
          <div className="space-y-4">
            <Input
              label="Street address"
              placeholder="e.g. 24, GV Residency Cross Street"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Area / Locality" value={area} onChange={(e) => handleAreaChange(e.target.value)}>
                {locations.filter((l) => l.active).map((loc) => (
                  <option key={loc.id} value={loc.name}>
                    {loc.name}
                  </option>
                ))}
              </Select>
              <Input label="Pincode" value={pincode} onChange={(e) => setPincode(e.target.value)} required />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Latitude" value={lat} onChange={(e) => setLat(e.target.value)} hint="Auto-filled from locality" />
              <Input label="Longitude" value={lng} onChange={(e) => setLng(e.target.value)} hint="Editable pin position" />
            </div>
            <p className="flex items-start gap-2 rounded-lg border border-border bg-surface p-3 text-xs text-muted-foreground">
              <MapPin className="h-4 w-4 shrink-0 text-primary mt-0.5" />
              Interactive Google Maps / Mapbox pin picker will connect directly to these latitude & longitude fields in production.
            </p>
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

        {/* Step 4: Facilities & Monthly Charges */}
        {step === 3 && (
          <div className="space-y-6">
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

            <div className="border-t border-border pt-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Additional Monthly Charges (Optional)</h3>
                <p className="text-xs text-muted-foreground">Leave blank to show &ldquo;Not specified&rdquo; publicly. Never enter estimated placeholders.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-border p-3 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-medium">
                    <input type="checkbox" checked={foodIncluded} onChange={(e) => setFoodIncluded(e.target.checked)} className="accent-primary" />
                    Food included in rent
                  </label>
                  {!foodIncluded && (
                    <Input type="number" min={0} inputMode="numeric" label="Food charge (₹/mo)" placeholder="Not specified" value={foodCharge} onChange={(e) => setFoodCharge(e.target.value)} />
                  )}
                </div>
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
                <div className="rounded-lg border border-border p-3 space-y-2">
                  <Input label="Other charge label" placeholder="e.g. Water / Wi-Fi" value={otherChargeLabel} onChange={(e) => setOtherChargeLabel(e.target.value)} />
                  <Input type="number" min={0} inputMode="numeric" label="Amount (₹/mo)" placeholder="Not specified" value={otherMonthlyCharge} onChange={(e) => setOtherMonthlyCharge(e.target.value)} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 5: Photos */}
        {step === 4 && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Select property photos below (in production, direct uploads stream to Supabase Storage) and choose your primary cover image.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {SAMPLE_PHOTOS.map((photo) => {
                const selected = images.find((i) => i.url === photo.url);
                return (
                  <div
                    key={photo.url}
                    className={cn(
                      "overflow-hidden rounded-xl border-2 transition-colors",
                      selected ? "border-primary" : "border-border"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSamplePhoto(photo)}
                      className="block w-full aspect-[4/3] overflow-hidden bg-muted cursor-pointer"
                    >
                      <PropertyImage src={photo.url} alt={photo.alt} />
                    </button>
                    <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] bg-background">
                      <span className="truncate font-medium">{photo.alt}</span>
                      {selected && (
                        <button
                          type="button"
                          onClick={() => setPrimaryImage(selected.id)}
                          aria-label="Set as primary cover"
                          className="shrink-0 ml-1 cursor-pointer"
                        >
                          <Star
                            className={cn(
                              "h-3.5 w-3.5",
                              selected.isPrimary ? "fill-amber-500 text-amber-500" : "text-muted-foreground"
                            )}
                          />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 6: Review */}
        {step === 5 && (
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
              <p className="text-xs text-muted-foreground">
                {facilities.length} facilities selected · {images.length} photos attached
              </p>
            </div>
          </div>
        )}

        {/* Stepper actions */}
        <div className="flex items-center justify-between border-t border-border pt-5">
          <Button
            variant="outline"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
          >
            <ChevronLeft className="h-4 w-4" /> Back
          </Button>
          {step < STEPS.length - 1 ? (
            <Button onClick={nextStep}>
              Continue <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={() => void handlePublish()} loading={saving} disabled={saving}>
              {saving ? "Saving..." : existingProperty ? "Save Changes" : "Submit for Verification"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
