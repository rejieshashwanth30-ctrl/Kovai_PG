import type { TimeSeriesPoint } from "@/lib/listing-health";

interface TrendChartProps {
  title: string;
  subtitle?: string;
  data: TimeSeriesPoint[];
  metric: "views" | "enquiries";
  color?: string;
}

/**
 * Lightweight, accessible SVG bar/area chart with zero external bundle bloat.
 * Displays an honest empty state when no real activity exists yet.
 */
export function TrendChart({
  title,
  subtitle,
  data,
  metric,
  color = "#2442AD",
}: TrendChartProps) {
  const total = data.reduce((sum, d) => sum + d[metric], 0);
  const maxVal = Math.max(...data.map((d) => d[metric]), 1);

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {data.length > 0 && (
          <span className="text-lg font-semibold text-foreground tabular-nums">
            {total.toLocaleString("en-IN")}
          </span>
        )}
      </div>

      {data.length === 0 || total === 0 ? (
        <div className="flex h-36 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface text-center px-4">
          <p className="text-xs font-semibold text-foreground">No analytics yet</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Once students start viewing your property, performance data will appear here.
          </p>
        </div>
      ) : (
        <div className="flex items-end gap-1.5 sm:gap-2 h-36 pt-3" role="img" aria-label={title}>
          {data.map((point) => {
            const pct = Math.max(4, Math.round((point[metric] / maxVal) * 100));
            return (
              <div
                key={point.label}
                className="flex flex-1 flex-col items-center justify-end gap-1.5 h-full group"
              >
                <span className="text-[10px] font-medium text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                  {point[metric]}
                </span>
                <div
                  className="w-full max-w-[34px] rounded-t-md transition-all"
                  style={{ height: `${pct}%`, backgroundColor: color, opacity: 0.88 }}
                  title={`${point.label}: ${point[metric]}`}
                />
                <span className="text-[10px] text-muted-foreground truncate max-w-full">
                  {point.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
