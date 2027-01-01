"use client";

import Link from "next/link";
import { BadgeCheck, ChevronRight, Heart, MapPin, Share2, Star } from "lucide-react";
import type { Property } from "@/types/domain";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
import { Badge } from "@/components/ui/badge";
import { AccommodationBadge } from "@/components/property/accommodation-badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PropertyHeader({ property }: { property: Property }) {
  const { savedIds, toggleSaved, showToast } = useMarketplace();
  const { t } = useLanguage();
  const isSaved = savedIds.includes(property.id);

  async function handleShare() {
    try {
      const url = window.location.href;
      if (navigator.share) {
        await navigator.share({ title: property.name, text: `${property.name} in ${property.location.area}`, url });
      } else {
        await navigator.clipboard.writeText(url);
        showToast({ title: t("property.linkCopied"), description: t("property.linkCopiedDesc"), variant: "success" });
      }
    } catch {
      // User cancelled share sheet
    }
  }

  return (
    <div className="space-y-4">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground overflow-x-auto no-scrollbar">
        <Link href="/" className="hover:text-foreground whitespace-nowrap">
          {t("bottomNav.home")}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <Link href="/explore" className="hover:text-foreground whitespace-nowrap">
          {t("nav.explore")}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <Link
          href={`/explore?area=${encodeURIComponent(property.location.area)}`}
          className="hover:text-foreground whitespace-nowrap"
        >
          {property.location.area}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate font-medium text-foreground">{property.name}</span>
      </nav>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <AccommodationBadge gender={property.gender} type={property.type} size="md" />
            {property.verificationStatus === "verified" ? (
              <Badge variant="success" className="gap-1">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {t("common.kovaiVerified")}
              </Badge>
            ) : (
              <Badge variant="warning">{t("property.pendingVerification")}</Badge>
            )}
            {property.isNew && <Badge variant="primary">NEW</Badge>}
          </div>

          <h1 className="text-balance text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            {property.name}
          </h1>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-secondary-text">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              {property.location.area}, {property.location.city}
            </span>
            {property.rating !== null ? (
              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                <Star className="h-4 w-4 fill-amber-500 text-amber-500" aria-hidden="true" />
                {property.rating.toFixed(1)}
                <span className="font-normal text-muted-foreground">
                  ({t("common.reviewCount", { count: property.reviewsCount })})
                </span>
              </span>
            ) : (
              <span className="text-muted-foreground">{t("common.noReviewsYet")}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleShare} className="h-10 sm:h-9 px-3.5">
            <Share2 className="h-4 w-4" />
            {t("common.share")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => toggleSaved(property.id)}
            aria-pressed={isSaved}
            className="h-10 sm:h-9 px-3.5"
          >
            <Heart
              className={cn("h-4 w-4", isSaved ? "fill-danger text-danger" : "")}
              aria-hidden="true"
            />
            {isSaved ? t("common.saved") : t("common.save")}
          </Button>
        </div>
      </div>
    </div>
  );
}
