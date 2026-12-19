import {
  Wifi,
  Utensils,
  Car,
  Cctv,
  Zap,
  Bath,
  WashingMachine,
  Snowflake,
  Flame,
  BookOpen,
} from "lucide-react";
import type { FacilityKey } from "@/types/domain";

export function FacilityIcon({
  facility,
  className = "h-4 w-4",
}: {
  facility: FacilityKey;
  className?: string;
}) {
  switch (facility) {
    case "wifi":
      return <Wifi className={className} aria-hidden="true" />;
    case "food":
      return <Utensils className={className} aria-hidden="true" />;
    case "parking":
      return <Car className={className} aria-hidden="true" />;
    case "cctv":
      return <Cctv className={className} aria-hidden="true" />;
    case "power_backup":
      return <Zap className={className} aria-hidden="true" />;
    case "attached_bathroom":
      return <Bath className={className} aria-hidden="true" />;
    case "washing_machine":
      return <WashingMachine className={className} aria-hidden="true" />;
    case "ac":
      return <Snowflake className={className} aria-hidden="true" />;
    case "hot_water":
      return <Flame className={className} aria-hidden="true" />;
    case "study_area":
      return <BookOpen className={className} aria-hidden="true" />;
  }
}
