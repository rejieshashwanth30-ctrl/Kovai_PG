"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Sparkles, TrendingUp, BarChart3, ShieldCheck } from "lucide-react";
import { OwnerShell } from "@/components/owner/owner-shell";
import { StatCard } from "@/components/dashboard/stat-card";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { Tabs } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { AccommodationBadge } from "@/components/property/accommodation-badge";
import type { TimeSeriesPoint } from "@/lib/listing-health";

interface OwnerAnalyticsResponse {
  range: string;
  totals: {
    listings: number;
    views: number;
    saves: number;
    enquiries: number;
    contactClicks: number;
  };
  rangeEvents: {
    views: number;
    saves: number;
    enquiries: number;
    contactClicks: number;
  };
  series: TimeSeriesPoint[];
  properties: Array<{
    id: string;
    name: string;
    area: string;
    gender: string;
    type: string;
    viewsCount: number;
    savesCount: number;
    enquiriesCount: number;
    contactClicksCount: number;
  }>;
}

export default function OwnerAnalyticsPage() {
  const [range, setRange] = useState<"7d" | "30d" | "90d" | "all">("30d");
  const [data, setData] = useState<OwnerAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    fetch(`/api/owner/analytics?range=${encodeURIComponent(range)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed");
        return (await res.json()) as OwnerAnalyticsResponse;
      })
      .then((json) => {
        if (!cancelled) setData(json);
      })
      .catch(() => {
        if (!cancelled) setError("Unable to load analytics right now.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [range]);

  return (
    <OwnerShell>
      <div className="space-y-8">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Property Analytics
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Real views, saves, enquiries, and contact clicks aggregated server-side from your listings.
          </p>
        </header>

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

        {error && (
          <p role="alert" className="rounded-lg border border-danger-border bg-danger-subtle px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}

        <section className="grid gap-4 grid-cols-2 lg:grid-cols-5">
          <StatCard label="Total Listings" value={loading ? "—" : (data?.totals.listings ?? 0)} />
          <StatCard label="Total Views" value={loading ? "—" : (data?.totals.views ?? 0).toLocaleString("en-IN")} tone="primary" />
          <StatCard label="Total Saves" value={loading ? "—" : (data?.totals.saves ?? 0).toLocaleString("en-IN")} />
          <StatCard label="Total Enquiries" value={loading ? "—" : (data?.totals.enquiries ?? 0)} tone="success" />
          <StatCard label="Contact Clicks" value={loading ? "—" : (data?.totals.contactClicks ?? 0)} />
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <TrendChart title="Views trend" subtitle={`Events recorded (${range})`} data={data?.series ?? []} metric="views" color="#2442AD" />
          <TrendChart title="Enquiries trend" subtitle={`Events recorded (${range})`} data={data?.series ?? []} metric="enquiries" color="#15803D" />
        </section>

        <section className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-base font-semibold text-foreground">Performance by Property</h2>
          </div>
          {!loading && (data?.properties.length ?? 0) === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<BarChart3 className="h-6 w-6" />}
                title="No properties yet"
                description="Add a property to begin tracking real views, saves, enquiries, and contact clicks."
                actionLabel="Add Property"
                actionHref="/owner/properties/new"
              />
            </div>
          ) : (
            <div className="divide-y divide-border">
              {(data?.properties ?? []).map((p) => (
                <Link
                  key={p.id}
                  href={`/owner/properties/${p.id}`}
                  className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between px-5 py-4 hover:bg-surface"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">{p.name}</p>
                      <AccommodationBadge
                        gender={p.gender}
                        type={
                          p.type === "hostel"
                            ? "Hostel"
                            : p.type === "private_room"
                              ? "Private Room"
                              : p.type === "shared_room"
                                ? "Shared Room"
                                : "PG"
                        }
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">{p.area}</p>
                  </div>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs tabular-nums text-secondary-text">
                    <span><strong className="text-foreground">{p.viewsCount}</strong> views</span>
                    <span><strong className="text-foreground">{p.savesCount}</strong> saves</span>
                    <span><strong className="text-foreground">{p.enquiriesCount}</strong> enquiries</span>
                    <span><strong className="text-foreground">{p.contactClicksCount}</strong> contact clicks</span>
                    <span className="text-primary font-semibold">Details →</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">Owner Growth Options (Future Ready)</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: Sparkles, title: "Featured Listing", badge: "Coming soon", desc: "Priority placement on relevant area & college searches." },
              { icon: TrendingUp, title: "Premium Listing", badge: "Coming soon", desc: "Extended comparison insights and highlight placement." },
              { icon: ShieldCheck, title: "Kovai PG Verified", badge: "Active", desc: "Public trust badge after admin review." },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-xl border border-dashed border-border-strong bg-surface p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Icon className="h-4 w-4 text-primary" /> {item.title}
                    </span>
                    <Badge variant={item.badge === "Active" ? "success" : "neutral"}>{item.badge}</Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </OwnerShell>
  );
}
