/**
 * Pure notification helpers shared between client and server.
 */

/**
 * Formats an unread badge count consistently across Notification Bell and nav items:
 * - 0 or negative => null (hide badge)
 * - 1..9          => exact count ("1".."9")
 * - 10..99        => "9+"
 * - > 99          => "99+"
 */
export function formatBadgeCount(count: number | null | undefined): string | null {
  if (typeof count !== "number" || !Number.isFinite(count) || count <= 0) {
    return null;
  }
  if (count > 99) return "99+";
  if (count > 9) return "9+";
  return String(Math.floor(count));
}

/**
 * Validates that a notification navigation link stays strictly inside this application.
 */
export function isSafeInternalHref(href: string | null | undefined): href is string {
  if (!href) return false;
  const trimmed = href.trim();
  return (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.includes("\\") &&
    !/[\u0000-\u001f]/.test(trimmed)
  );
}
