"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X, Images } from "lucide-react";
import type { PropertyImage as PropertyImageType } from "@/types/domain";
import { PropertyImage } from "@/components/ui/property-image";
import { cn } from "@/lib/utils";

interface PropertyGalleryProps {
  images: PropertyImageType[];
  propertyName: string;
}

export function PropertyGallery({ images, propertyName }: PropertyGalleryProps) {
  const safeImages =
    images.length > 0
      ? images
      : [{ id: "fallback", url: "", alt: propertyName, category: "room" as const }];

  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || safeImages.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 40) {
      if (delta < 0) next();
      else prev();
    }
  }

  const mainImage = safeImages[activeIndex] ?? safeImages[0];
  const thumbnails = safeImages.slice(0, 5);

  function prev() {
    setActiveIndex((i) => (i === 0 ? safeImages.length - 1 : i - 1));
  }

  function next() {
    setActiveIndex((i) => (i === safeImages.length - 1 ? 0 : i + 1));
  }

  return (
    <>
      {/* Desktop Grid */}
      <div className="hidden md:grid grid-cols-4 gap-2.5 overflow-hidden rounded-2xl border border-border bg-muted">
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className={cn(
            "relative overflow-hidden cursor-pointer group",
            safeImages.length >= 3 ? "col-span-2 row-span-2 aspect-[16/10] h-full" : "col-span-4 aspect-[16/7]"
          )}
        >
          <PropertyImage
            src={safeImages[0].url}
            alt={safeImages[0].alt}
            loading="eager"
            className="transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </button>

        {safeImages.length >= 3 &&
          thumbnails.slice(1, 5).map((img, i) => {
            const targetIdx = i + 1;
            const isLast = i === 3 && safeImages.length > 5;
            return (
              <button
                key={img.id}
                type="button"
                onClick={() => {
                  setActiveIndex(targetIdx);
                  setLightboxOpen(true);
                }}
                className="relative aspect-[4/3] overflow-hidden cursor-pointer group"
              >
                <PropertyImage
                  src={img.url}
                  alt={img.alt}
                  className="transition-transform duration-300 group-hover:scale-[1.03]"
                />
                {isLast && (
                  <span className="absolute inset-0 flex items-center justify-center bg-slate-900/55 text-sm font-semibold text-white">
                    +{safeImages.length - 5} more
                  </span>
                )}
              </button>
            );
          })}
      </div>

      {/* Mobile Swipe / Arrow Carousel */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative md:hidden overflow-hidden rounded-xl border border-border bg-muted aspect-[16/10] select-none touch-pan-y"
      >
        <PropertyImage
          src={mainImage.url}
          alt={mainImage.alt}
          loading="eager"
        />
        {safeImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous photo"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next photo"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
        <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-slate-900/75 px-2 py-1 text-[11px] font-medium text-white">
          <Images className="h-3 w-3" />
          {activeIndex + 1} / {safeImages.length}
        </span>
      </div>

      {/* Lightbox Modal */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Property photo gallery"
        >
          <div className="flex items-center justify-between text-white pb-3">
            <span className="text-sm font-medium">
              {activeIndex + 1} / {safeImages.length} — {safeImages[activeIndex]?.alt}
            </span>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close gallery"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="relative flex flex-1 items-center justify-center min-h-0">
            <button
              type="button"
              onClick={prev}
              aria-label="Previous photo"
              className="absolute left-2 sm:left-6 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <img
              src={safeImages[activeIndex]?.url}
              alt={safeImages[activeIndex]?.alt}
              className="max-h-full max-w-full rounded-lg object-contain"
            />
            <button
              type="button"
              onClick={next}
              aria-label="Next photo"
              className="absolute right-2 sm:right-6 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
