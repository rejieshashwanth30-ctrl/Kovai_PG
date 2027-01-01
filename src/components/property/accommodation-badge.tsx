"use client";

import type { AccommodationType, GenderPreference } from "@/types/domain";
import { useLanguage } from "@/context/language-context";
import { cn } from "@/lib/utils";

export type GenderCategoryCode = "BOYS" | "GIRLS" | "MIXED";

export function getGenderDisplayLabel(gender: GenderPreference | string | null | undefined): "Boys" | "Girls" | "Mixed" {
  const norm = (gender ?? "").toString().trim().toLowerCase();
  if (norm === "girls" || norm === "girl") return "Girls";
  if (norm === "mixed" || norm === "unisex") return "Mixed";
  return "Boys";
}

export function toGenderCategoryCode(gender: GenderPreference | string | null | undefined): GenderCategoryCode {
  const label = getGenderDisplayLabel(gender);
  if (label === "Girls") return "GIRLS";
  if (label === "Mixed") return "MIXED";
  return "BOYS";
}

function getTypeKey(type: string): string | null {
  switch (type) {
    case "PG":
      return "common.pg";
    case "Hostel":
      return "common.hostel";
    case "Private Room":
      return "common.privateRoom";
    case "Shared Room":
      return "common.sharedRoom";
    default:
      return null;
  }
}

interface AccommodationBadgeProps {
  gender: GenderPreference | GenderCategoryCode | string;
  type?: AccommodationType | string;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Accessible Boys / Girls / Mixed accommodation identity badge.
 * Always displays text (never relies on color alone) with subtle, high-contrast category tinting.
 */
export function AccommodationBadge({
  gender,
  type,
  size = "sm",
  className,
}: AccommodationBadgeProps) {
  const { t } = useLanguage();
  const label = getGenderDisplayLabel(gender);
  const localizedGender =
    label === "Girls"
      ? t("common.girls")
      : label === "Mixed"
        ? t("common.mixed")
        : t("common.boys");
  const typeKey = type ? getTypeKey(type) : null;
  const localizedType = type ? (typeKey ? t(typeKey) : type) : "";

  const tone =
    label === "Girls"
      ? "bg-pink-50 text-pink-800 border-pink-200/90"
      : label === "Mixed"
        ? "bg-purple-50 text-purple-800 border-purple-200/90"
        : "bg-blue-50 text-blue-800 border-blue-200/90";

  const dotColor =
    label === "Girls"
      ? "bg-pink-600"
      : label === "Mixed"
        ? "bg-purple-600"
        : "bg-blue-600";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-semibold leading-tight tracking-[0.01em] whitespace-nowrap shrink-0",
        size === "md" ? "px-3 py-1 text-xs" : "px-2.5 py-0.5 text-[11px]",
        tone,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", dotColor)} aria-hidden="true" />
      <span>
        {localizedGender}
        {localizedType ? ` · ${localizedType}` : ""}
      </span>
    </span>
  );
}
