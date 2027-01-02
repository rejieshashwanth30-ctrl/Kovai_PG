"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  Eye,
  Info,
  RefreshCw,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/language-context";
import { ADMIN_POLL_INTERVAL_MS } from "@/lib/visitor-analytics";
import { cn } from "@/lib/utils";

interface VisitorTrendPoint {
  date: string;
  label: string;
  visitors: number;
  newVisitors: number;
}

interface LiveActivityEntry {
  page: string;
  secondsAgo: number;
}

interface VisitorAnalyticsPayload {
  generatedAt: string;
  timezone: string;
  liveWindowSeconds: number;
  heartbeatIntervalSeconds: number;
  liveNow: number;
  totalUniqueVisitors: number;
  today: number;
  thisWeek: number;
  thisMonth: number;
  newVisitorsToday: number;
  returningVisitorsToday: number;
  totalPageViews: number;
  trend7d: VisitorTrendPoint[];
  liveActivity: LiveActivityEntry[];
}

export function VisitorAnalyticsSection({ showDetails = true }: { showDetails?: boolean }) {
  const { t } = useLanguage();
  const [data, setData] = useState<VisitorAnalyticsPayload | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const loadAnalytics = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch("/api/admin/analytics/visitors", {
        cache: "no-store",
        credentials: "same-origin",
        signal,
      });
      if (!res.ok) {
        if (!signal?.aborted) setError(true);
        return;
      }
      const json = (await res.json()) as VisitorAnalyticsPayload;
      if (!signal?.aborted) {
        setData(json);
        setError(false);
      }
    } catch {
      if (!signal?.aborted) {
        setError(true);
      }
    } finally {
      if (!signal?.aborted) {
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const fetchInitial = async () => {
      try {
        const res = await fetch("/api/admin/analytics/visitors", {
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        });
        if (!res.ok) {
          if (!controller.signal.aborted) setError(true);
          return;
        }
        const json = (await res.json()) as VisitorAnalyticsPayload;
        if (!controller.signal.aborted) {
          setData(json);
          setError(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setError(true);
        }
      }
    };
    void fetchInitial();

    const interval = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      void loadAnalytics();
    }, ADMIN_POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void loadAnalytics();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadAnalytics]);

  function handleManualRefresh() {
    setRefreshing(true);
    void loadAnalytics();
  }

  const maxTrend = data ? Math.max(...data.trend7d.map((p) => p.visitors), 1) : 1;
  const trendTotal = data ? data.trend7d.reduce((sum, p) => sum + p.visitors, 0) : 0;
  const updatedTimeLabel = data
    ? new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(new Date(data.generatedAt))
    : null;

  return (
    <section
      aria-label={t("visitorAnalytics.title")}
      className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-subtle)]"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-border pb-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {t("visitorAnalytics.title")}
            </h2>
            <button
              type="button"
              onClick={() => setInfoOpen((o) => !o)}
              aria-expanded={infoOpen}
              aria-label={t("visitorAnalytics.infoLabel")}
              title={t("visitorAnalytics.limitationNote")}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            {data && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-subtle px-2.5 py-0.5 text-[11px] font-semibold text-success">
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full bg-success",
                    data.liveNow > 0 && "animate-pulse"
                  )}
                  aria-hidden="true"
                />
                {t("visitorAnalytics.liveNow")}: {data.liveNow.toLocaleString("en-IN")}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">{t("visitorAnalytics.subtitle")}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {updatedTimeLabel && (
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {t("visitorAnalytics.updatedAt", { time: updatedTimeLabel })}
            </span>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={handleManualRefresh}
            className="gap-1.5"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} aria-hidden="true" />
            {t("visitorAnalytics.refresh")}
          </Button>
        </div>
      </div>

      {infoOpen && (
        <p className="rounded-lg border border-border bg-surface px-3.5 py-2.5 text-xs text-secondary-text">
          {t("visitorAnalytics.limitationNote")}
        </p>
      )}

      {/* Never display 0 when analytics failed */}
      {error && !data ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-warning-border bg-warning-subtle px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-warning" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-foreground">
                {t("visitorAnalytics.unavailableTitle")}
              </p>
              <p className="text-xs text-secondary-text">
                {t("visitorAnalytics.unavailableDesc")}
              </p>
            </div>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={handleManualRefresh}>
            {t("visitorAnalytics.retry")}
          </Button>
        </div>
      ) : !data ? (
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-5" aria-busy="true">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl border border-border bg-surface skeleton-shimmer" />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          {error && (
            <p
              role="status"
              className="rounded-lg border border-warning-border bg-warning-subtle px-3 py-2 text-xs text-warning"
            >
              {t("visitorAnalytics.unavailableTitle")} — {t("visitorAnalytics.updatedAt", { time: updatedTimeLabel ?? "" })}
            </p>
          )}

          {/* Primary 5 Visitor Metrics */}
          <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-5">
            <StatCard
              label={t("visitorAnalytics.liveNow")}
              value={data.liveNow.toLocaleString("en-IN")}
              subtext={t("visitorAnalytics.liveWindowHint", { seconds: data.liveWindowSeconds })}
              icon={<Activity className="h-4 w-4" aria-hidden="true" />}
              tone="success"
            />
            <StatCard
              label={t("visitorAnalytics.uniqueVisitors")}
              value={data.totalUniqueVisitors.toLocaleString("en-IN")}
              subtext={t("visitorAnalytics.uniqueVisitorsHint")}
              icon={<Users className="h-4 w-4" aria-hidden="true" />}
              tone="primary"
            />
            <StatCard
              label={t("visitorAnalytics.today")}
              value={data.today.toLocaleString("en-IN")}
              subtext={t("visitorAnalytics.todayHint")}
              icon={<CalendarDays className="h-4 w-4" aria-hidden="true" />}
            />
            <StatCard
              label={t("visitorAnalytics.thisWeek")}
              value={data.thisWeek.toLocaleString("en-IN")}
              subtext={t("visitorAnalytics.thisWeekHint")}
              icon={<TrendingUp className="h-4 w-4" aria-hidden="true" />}
            />
            <StatCard
              label={t("visitorAnalytics.thisMonth")}
              value={data.thisMonth.toLocaleString("en-IN")}
              subtext={t("visitorAnalytics.thisMonthHint")}
              icon={<CalendarRange className="h-4 w-4" aria-hidden="true" />}
            />
          </div>

          {/* Secondary Accurate Counts */}
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
            <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-medium text-secondary-text">
                <UserPlus className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <span>{t("visitorAnalytics.newToday")}</span>
              </div>
              <span className="text-base font-semibold text-foreground tabular-nums">
                {data.newVisitorsToday.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-medium text-secondary-text">
                <UserCheck className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
                <span>{t("visitorAnalytics.returningToday")}</span>
              </div>
              <span className="text-base font-semibold text-foreground tabular-nums">
                {data.returningVisitorsToday.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-medium text-secondary-text">
                <Eye className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
                <span>{t("visitorAnalytics.totalPageViews")}</span>
              </div>
              <span className="text-base font-semibold text-foreground tabular-nums">
                {data.totalPageViews.toLocaleString("en-IN")}
              </span>
            </div>
          </div>

          {showDetails && (
            <div className="grid gap-5 lg:grid-cols-3">
              {/* 7-day trend CSS bar chart */}
              <div className="lg:col-span-2 rounded-xl border border-border bg-surface/50 p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    {t("visitorAnalytics.trendTitle")}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {t("visitorAnalytics.trendSubtitle")}
                  </p>
                </div>

                {trendTotal === 0 ? (
                  <div className="flex h-36 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-background px-4 text-center">
                    <p className="text-xs font-semibold text-foreground">
                      {t("visitorAnalytics.trendEmptyTitle")}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {t("visitorAnalytics.trendEmptyDesc")}
                    </p>
                  </div>
                ) : (
                  <div
                    className="flex items-end gap-2 h-36 pt-3"
                    role="img"
                    aria-label={t("visitorAnalytics.trendTitle")}
                  >
                    {data.trend7d.map((point) => {
                      const pct = point.visitors > 0 ? Math.max(6, Math.round((point.visitors / maxTrend) * 100)) : 2;
                      return (
                        <div
                          key={point.date}
                          className="flex flex-1 flex-col items-center justify-end gap-1 h-full"
                        >
                          <span className="text-[10px] font-medium text-secondary-text tabular-nums">
                            {point.visitors}
                          </span>
                          <div
                            className={cn(
                              "w-full max-w-[36px] rounded-t-md transition-all",
                              point.visitors > 0 ? "bg-primary/90" : "bg-border"
                            )}
                            style={{ height: `${pct}%` }}
                            title={`${point.label}: ${point.visitors}`}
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

              {/* Privacy-safe live activity */}
              <div className="rounded-xl border border-border bg-surface/50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">
                    {t("visitorAnalytics.liveActivityTitle")}
                  </h3>
                  <span className="text-[11px] font-semibold text-success tabular-nums">
                    {data.liveNow}
                  </span>
                </div>

                {data.liveActivity.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-6 text-center">
                    {t("visitorAnalytics.noLiveActivity")}
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {data.liveActivity.map((item, idx) => (
                      <li key={`${item.page}-${item.secondsAgo}-${idx}`} className="flex items-center justify-between gap-2 py-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-medium text-foreground truncate">{item.page}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {t("visitorAnalytics.anonymousVisitor")}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                          {t("visitorAnalytics.secondsAgo", { count: item.secondsAgo })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          <p className="text-[11px] text-muted-foreground">
            {t("visitorAnalytics.limitationNote")}
          </p>
        </div>
      )}
    </section>
  );
}
