"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Eye,
  Heart,
  MessageSquare,
  Phone,
  MessageCircle,
  Navigation,
  Edit,
  AlertCircle,
  Building2,
  QrCode,
  Download,
  ShieldCheck,
  CalendarClock,
} from "lucide-react";
import { OwnerShell } from "@/components/owner/owner-shell";
import { QrStandeeModal } from "@/components/owner/qr-standee-modal";
import { StatCard } from "@/components/dashboard/stat-card";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { Tabs } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
import { isPropertyQrEligible } from "@/lib/qr-standee";
import { computeListingHealth, type TimeSeriesPoint } from "@/lib/listing-health";

interface PropertyAnalyticsResponse {
  totals: {
    views: number;
    saves: number;
    enquiries: number;
    contactClicks: number;
    whatsappClicks: number;
    phoneClicks: number;
    directionsClicks: number;
  };
  rangeEvents?: {
    shortStayViews: number;
    safetyViews: number;
    qrScans: number;
    qrPreviews: number;
    qrDownloads: number;
  };
  series: TimeSeriesPoint[];
}

export default function OwnerPropertyAnalyticsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { properties } = useMarketplace();
  const { t } = useLanguage();
  const [range, setRange] = useState<"7d" | "30d" | "90d" | "all">("30d");
  const [analytics, setAnalytics] = useState<PropertyAnalyticsResponse | null>(null);
  const [apiError, setApiError] = useState("");
  const [qrOpen, setQrOpen] = useState(false);

  const property = properties.find((p) => p.id === id);

  useEffect(() => {
    let cancelled = false;
    setApiError("");
    fetch(`/api/owner/analytics/${encodeURIComponent(id)}?range=${encodeURIComponent(range)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (res.status === 403) throw new Error("You don't have permission to view analytics for this property.");
        if (!res.ok) throw new Error("Unable to load analytics for this property.");
        return (await res.json()) as PropertyAnalyticsResponse;
      })
      .then((json) => {
        if (!cancelled) setAnalytics(json);
      })
      .catch((err) => {
        if (!cancelled) setApiError(err instanceof Error ? err.message : "Unable to load analytics.");
      });
    return () => {
      cancelled = true;
    };
  }, [id, range]);

  if (!property && !analytics) {
    return (
      <OwnerShell>
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title={apiError ? "Access denied" : "Property not found"}
          description={apiError || "Select one of your properties from My Properties."}
          actionLabel="My Properties"
          actionHref="/owner/properties"
        />
      </OwnerShell>
    );
  }

  const eng = analytics?.totals ?? {
    views: property?.viewsCount ?? 0,
    saves: property?.savesCount ?? 0,
    enquiries: property?.enquiriesCount ?? 0,
    contactClicks: property?.contactClicksCount ?? 0,
    whatsappClicks: property?.whatsappClicksCount ?? 0,
    phoneClicks: property?.phoneClicksCount ?? 0,
    directionsClicks: property?.directionsClicksCount ?? 0,
  };
  const health = property ? computeListingHealth(property) : null;
  const series = analytics?.series ?? [];

  const funnelSteps = [
    { label: "Views", value: eng.views },
    { label: "Saves", value: eng.saves },
    { label: "Enquiries", value: eng.enquiries },
    { label: "Contact clicks", value: eng.contactClicks },
  ];
  const funnelMax = Math.max(eng.views, 1);

  return (
    <OwnerShell>
      <div className="space-y-8">
        <header className="space-y-3 border-b border-border pb-5">
          <Link href="/owner/properties" className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary-text hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to My Properties
          </Link>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                {property?.name ?? "Property Analytics"}
              </h1>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {property ? `${property.location.area}, Coimbatore · ` : ""}Server-aggregated property analytics
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {property && isPropertyQrEligible(property) && (
                <Button variant="outline" size="sm" onClick={() => setQrOpen(true)}>
                  <QrCode className="h-3.5 w-3.5" /> {t("qr.createAction")}
                </Button>
              )}
              <Link href={`/owner/properties/${id}/edit`} className={buttonStyles("outline", "sm")}>
                <Edit className="h-3.5 w-3.5" /> Edit Listing
              </Link>
              <Link href={`/property/${id}`} className={buttonStyles("secondary", "sm")}>
                Public View
              </Link>
            </div>
          </div>
        </header>

        {apiError && (
          <p role="alert" className="rounded-lg border border-danger-border bg-danger-subtle px-4 py-3 text-sm text-danger">
            {apiError}
          </p>
        )}

        <Tabs
          value={range}
          onChange={setRange}
          options={[
            { value: "7d", label: "Last 7 days" },
            { value: "30d", label: "Last 30 days" },
            { value: "90d", label: "90 days" },
            { value: "all", label: "All time" },
          ]}
        />

        <section className="grid gap-4 grid-cols-2 lg:grid-cols-3">
          <StatCard label="Views" value={eng.views.toLocaleString("en-IN")} icon={<Eye className="h-4 w-4" />} tone="primary" />
          <StatCard label="Saves" value={eng.saves.toLocaleString("en-IN")} icon={<Heart className="h-4 w-4" />} />
          <StatCard label="Enquiries" value={eng.enquiries} icon={<MessageSquare className="h-4 w-4" />} tone="success" />
          <StatCard label="Contact clicks" value={eng.contactClicks} icon={<Phone className="h-4 w-4" />} />
          <StatCard label="WhatsApp clicks" value={eng.whatsappClicks} icon={<MessageCircle className="h-4 w-4" />} />
          <StatCard label="Direction requests" value={eng.directionsClicks} icon={<Navigation className="h-4 w-4" />} />
        </section>

        {analytics?.rangeEvents && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-foreground">
              {t("qr.title")} &amp; Feature Engagement ({range})
            </h2>
            <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
              <StatCard
                label={t("qr.qrScans")}
                value={analytics.rangeEvents.qrScans}
                icon={<QrCode className="h-4 w-4" />}
                tone="primary"
              />
              <StatCard
                label={t("qr.qrPreviews")}
                value={analytics.rangeEvents.qrPreviews}
                icon={<Eye className="h-4 w-4" />}
              />
              <StatCard
                label={t("qr.qrDownloads")}
                value={analytics.rangeEvents.qrDownloads}
                icon={<Download className="h-4 w-4" />}
              />
              <StatCard
                label={t("shortStay.badge")}
                value={analytics.rangeEvents.shortStayViews}
                icon={<CalendarClock className="h-4 w-4" />}
              />
              <StatCard
                label={t("offers.safety")}
                value={analytics.rangeEvents.safetyViews}
                icon={<ShieldCheck className="h-4 w-4" />}
              />
            </div>
          </section>
        )}

        <section className="grid gap-5 lg:grid-cols-2">
          <TrendChart title="Views trend" subtitle={`Recorded events (${range})`} data={series} metric="views" color="#2442AD" />
          <TrendChart title="Enquiries trend" subtitle={`Recorded events (${range})`} data={series} metric="enquiries" color="#15803D" />
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-6 space-y-4">
            <h2 className="text-base font-semibold text-foreground">Conversion Funnel</h2>
            {eng.views === 0 ? (
              <p className="text-sm text-muted-foreground">
                No analytics yet. Once students start viewing your property, real activity will appear here.
              </p>
            ) : (
              <div className="space-y-3.5">
                {funnelSteps.map((step) => {
                  const pct = Math.max(4, Math.round((step.value / funnelMax) * 100));
                  return (
                    <div key={step.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-foreground">{step.label}</span>
                        <span className="font-semibold tabular-nums">{step.value.toLocaleString("en-IN")}</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {health && (
            <div className="rounded-xl border border-border bg-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-foreground">Listing Health — {health.score}%</h2>
                <Badge variant={health.score >= 85 ? "success" : health.score >= 60 ? "warning" : "danger"}>
                  {health.label}
                </Badge>
              </div>
              <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full bg-success" style={{ width: `${health.score}%` }} />
              </div>
              {health.missing.length === 0 ? (
                <p className="text-sm text-success">Everything looks complete and up to date.</p>
              ) : (
                <ul className="space-y-2 text-sm text-secondary-text">
                  {health.missing.map((m) => (
                    <li key={m.id} className="flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 mt-0.5 text-warning shrink-0" />
                      <span>{m.text}</span>
                    </li>
                  ))}
                </ul>
              )}
              <Link href={`/owner/properties/${id}/edit`} className={buttonStyles("outline", "sm")}>
                Improve Listing
              </Link>
            </div>
          )}
        </section>
      </div>
      <QrStandeeModal
        open={qrOpen}
        propertyId={qrOpen ? id : null}
        onClose={() => setQrOpen(false)}
      />
    </OwnerShell>
  );
}
