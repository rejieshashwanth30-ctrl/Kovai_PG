/**
 * Subtle branded loading screen using the official Kovai PG logo.
 * Minimal opacity pulse only — never rotates or distorts the logo.
 */
export function BrandedLoader({ label = "Loading..." }: { label?: string }) {
  return (
    <div
      className="flex min-h-[240px] flex-col items-center justify-center gap-3 px-4 py-12"
      role="status"
      aria-live="polite"
    >
      <img
        src="/brand/kovaipg-logo.png"
        alt="Kovai PG"
        width={1042}
        height={317}
        className="h-10 w-auto object-contain animate-pulse"
      />
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
    </div>
  );
}
