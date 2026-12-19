import type { FacilityKey } from "@/types/domain";

export interface FacilityMeta {
  key: FacilityKey;
  label: string;
  shortLabel: string;
  category: "Essentials" | "Comfort" | "Safety" | "Study";
}

export const FACILITIES: FacilityMeta[] = [
  { key: "wifi", label: "High-speed Wi-Fi", shortLabel: "Wi-Fi", category: "Essentials" },
  { key: "food", label: "Homely Food", shortLabel: "Food", category: "Essentials" },
  { key: "cctv", label: "CCTV Security", shortLabel: "CCTV", category: "Safety" },
  { key: "parking", label: "Two-wheeler Parking", shortLabel: "Parking", category: "Essentials" },
  { key: "power_backup", label: "Power Backup", shortLabel: "Power backup", category: "Essentials" },
  { key: "attached_bathroom", label: "Attached Bathroom", shortLabel: "Attached bath", category: "Comfort" },
  { key: "washing_machine", label: "Washing Machine", shortLabel: "Laundry", category: "Comfort" },
  { key: "ac", label: "Air Conditioning", shortLabel: "AC", category: "Comfort" },
  { key: "hot_water", label: "Hot Water (Geyser)", shortLabel: "Hot water", category: "Comfort" },
  { key: "study_area", label: "Dedicated Study Area", shortLabel: "Study area", category: "Study" },
];

export const FACILITY_MAP: Record<FacilityKey, FacilityMeta> = FACILITIES.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<FacilityKey, FacilityMeta>
);
