import Link from "next/link";
import { cn } from "@/lib/utils";

interface KovaiPGLogoProps {
  href?: string;
  size?: "sm" | "md" | "footer" | "lg";
  showTagline?: boolean;
  className?: string;
  priority?: boolean;
}

const heightClasses: Record<NonNullable<KovaiPGLogoProps["size"]>, string> = {
  sm: "h-7",                // 28px — mobile header & dashboard sidebar
  md: "h-7 sm:h-[34px]",    // 28px mobile / 34px desktop navbar
  footer: "h-11",           // 44px — footer lockup
  lg: "h-12 sm:h-14",       // 48–56px — auth pages
};

/**
 * Official single-source-of-truth Kovai PG brand logo component.
 * Uses the finalized logo asset verbatim — do not recolor, redraw, crop, or add effects.
 */
export function KovaiPGLogo({
  href = "/",
  size = "md",
  showTagline = false,
  className,
  priority = false,
}: KovaiPGLogoProps) {
  const image = (
    <span className={cn("inline-flex flex-col items-start select-none", className)}>
      <img
        src="/brand/kovaipg-logo.png"
        alt="Kovai PG — Find. Compare. Stay."
        width={1042}
        height={317}
        decoding={priority ? "sync" : "async"}
        loading={priority ? "eager" : "lazy"}
        className={cn("w-auto max-w-full object-contain", heightClasses[size])}
      />
      {showTagline && (
        <span className="mt-2 text-xs font-medium tracking-wide text-muted-foreground">
          Find. Compare. Stay.
        </span>
      )}
    </span>
  );

  if (!href) return image;

  return (
    <Link
      href={href}
      aria-label="Kovai PG Home"
      className="inline-flex items-center rounded-sm focus-visible:outline-primary shrink-0"
    >
      {image}
    </Link>
  );
}
