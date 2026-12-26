import type { TimeSeriesPoint } from "@/lib/listing-health";

export type AnalyticsRange = "7d" | "30d" | "90d" | "all";

export function getRangeStart(range: AnalyticsRange): Date | null {
  const now = Date.now();
  if (range === "7d") return new Date(now - 7 * 24 * 60 * 60 * 1000);
  if (range === "30d") return new Date(now - 30 * 24 * 60 * 60 * 1000);
  if (range === "90d") return new Date(now - 90 * 24 * 60 * 60 * 1000);
  return null;
}

/**
 * Aggregates analytics events at an appropriate granularity for the chosen range:
 * - 7d / 30d -> daily buckets
 * - 90d -> weekly buckets (ISO week start)
 * - all -> monthly buckets
 * Avoids silently truncating 90d/all series to 14 days.
 */
export function bucketAnalyticsEvents(
  events: Array<{ type: string; createdAt: Date }>,
  range: AnalyticsRange
): TimeSeriesPoint[] {
  const bucketMap = new Map<string, { label: string; views: number; enquiries: number }>();

  for (const ev of events) {
    let key: string;
    let label: string;

    if (range === "all") {
      key = ev.createdAt.toISOString().slice(0, 7); // YYYY-MM
      label = ev.createdAt.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    } else if (range === "90d") {
      const d = new Date(Date.UTC(ev.createdAt.getUTCFullYear(), ev.createdAt.getUTCMonth(), ev.createdAt.getUTCDate()));
      const day = d.getUTCDay();
      const diff = day === 0 ? -6 : 1 - day; // Monday start
      d.setUTCDate(d.getUTCDate() + diff);
      key = d.toISOString().slice(0, 10);
      label = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    } else {
      key = ev.createdAt.toISOString().slice(0, 10);
      label = ev.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    }

    const existing = bucketMap.get(key) ?? { label, views: 0, enquiries: 0 };
    if (ev.type === "PROPERTY_VIEW") existing.views += 1;
    if (ev.type === "ENQUIRY_SENT") existing.enquiries += 1;
    bucketMap.set(key, existing);
  }

  return Array.from(bucketMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, val]) => val);
}
