"use client";

import { useState } from "react";
import Image from "next/image";
import { Building2 } from "lucide-react";
import { cn } from "@/lib/utils";

const CONFIGURED_SUPABASE_HOST = (() => {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return null;
  try {
    return new URL(raw).hostname;
  } catch {
    return null;
  }
})();

function canUseNextImage(src: string): boolean {
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("\\")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    const hostOk = CONFIGURED_SUPABASE_HOST
      ? parsed.hostname === CONFIGURED_SUPABASE_HOST
      : parsed.hostname.endsWith(".supabase.co");
    return hostOk && parsed.pathname.startsWith("/storage/v1/object/public/property-images/");
  } catch {
    return false;
  }
}

interface PropertyImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
  sizes?: string;
  priority?: boolean;
}

/**
 * Renders optimized Next.js AVIF/WebP images for Supabase Storage & same-origin assets.
 * Avoids importing Zod in client bundles; falls back cleanly to placeholder on error.
 */
export function PropertyImage({
  src,
  alt,
  className,
  loading = "lazy",
  sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw",
  priority = false,
}: PropertyImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center bg-muted text-muted-foreground gap-1.5 h-full w-full",
          className
        )}
        role="img"
        aria-label={alt}
      >
        <Building2 className="h-7 w-7 opacity-60" />
        <span className="text-[11px] font-medium">No property image available</span>
      </div>
    );
  }

  if (canUseNextImage(src)) {
    return (
      <div className="relative h-full w-full">
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          loading={priority ? undefined : loading}
          onError={() => setFailed(true)}
          className={cn("object-cover", className)}
        />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      onError={() => setFailed(true)}
      className={cn("h-full w-full object-cover", className)}
    />
  );
}
