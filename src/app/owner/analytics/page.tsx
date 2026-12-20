"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, Sparkles, TrendingUp, BarChart3, ShieldCheck } from "lucide-react";
import { OwnerShell } from "@/components/owner/owner-shell";
import { StatCard } from "@/components/dashboard/stat-card";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { Tabs } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useMarketplace } from "@/context/marketplace-context";
import { buildPropertySeries, computePropertyEngagement } from "@/lib/listing-health";

export default function OwnerAnalyticsPage() {
  const { properties, currentOwner } = useMarketplace();
  const [range, setRange] = useState<"7d" | "30d" | "90d" | "all">("30d");
  const ownerId = currentOwner.id;
  const myProperties = properties.filter((p) => p.ownerId === ownerId);

  const totals = myProperties.reduce(
    (acc, p) => {
      const e = computePropertyEngagement(p);
      return {
        views: acc.views + e.views,
        saves: acc.saves + e.saves,
        enquiries: acc.enquiries + e.enquiries,
        contacts: acc.contacts + e.contactClicks,
      };
    },
    { views: 0, saves: 0, enquiries: 0, contacts: 0 }
  );

  // Aggregate deterministic time series across owner properties
  const combinedSeries = myProperties.length > 0 && totals.views > 0
    ? buildPropertySeries(
        { ...myProperties[0], viewsCount: totals.views, enquiriesCount: totals.enquiries },
        range
      )
    : [];

  return (
    <OwnerShell>
      <div className="space-y-8">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Property Analytics
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track views, saves, enquiries, and contact actions across all your listings.
          </p>
        </header>

        <Tabs
          value={range}
          onChange={setRange}
          options={[
            { value: "7d", label: "7 days" },
            { value: "30d", label: "30 days" },
            { value: "90d", label: "90 days" },
            { value: "all", label: "All time" },
          ]}
        />

        <section className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Views" value={totals.views.toLocaleString("en-IN")} tone="primary" />
          <StatCard label="Total Saves" value={totals.saves.toLocaleString("en-IN")} />
          <StatCard label="Total Enquiries" value={totals.enquiries} tone="success" />
          <StatCard label="Contact Actions" value={totals.contacts} />
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <TrendChart title="Views over time" data={combinedSeries} metric="views" color="#2442AD" />
          <TrendChart title="Enquiries over time" data={combinedSeries} metric="enquiries" color="#15803D" />
        </section>

        {/* Per-property links */}
        <section className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-base font-semibold text-foreground">Performance by Property</h2>
          </div>
          <div className="divide-y divide-border">
            {myProperties.map((p) => {
              const e = computePropertyEngagement(p);
              return (
                <Link
                  key={p.id}
                  href={`/owner/properties/${p.id}`}
                  className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between px-5 py-4 hover:bg-surface"
                >
                  <div>
                    <p className="text-sm font-semibold text-foreground">{p.name}</p>
                    <p className="text-xs text-muted-foreground">{p.location.area}</p>
                  </div>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs tabular-nums text-secondary-text">
                    <span><strong className="text-foreground">{e.views}</strong> views</span>
                    <span><strong className="text-foreground">{e.saves}</strong> saves</span>
                    <span><strong className="text-foreground">{e.enquiries}</strong> enquiries</span>
                    <span className="text-primary font-semibold">Funnel →</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Future Owner Monetization Ready (No fake payments) */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">Owner Growth Options (Future Ready)</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: Sparkles, title: "Featured Listing", badge: "Coming soon", desc: "Priority placement on relevant area & college searches." },
              { icon: TrendingUp, title: "Premium Listing", badge: "Coming soon", desc: "Extended comparison insights and highlight placement." },
              { icon: BarChart3, title: "Lead Analytics", badge: "Preview", desc: "Detailed conversion breakdowns from views to enquiries." },
              { icon: ShieldCheck, title: "Verified Owner", badge: "Active", desc: "Public trust badge after admin confirmation of identity." },
              { icon: BadgeCheck, title: "Promotion Boost", badge: "Coming soon", desc: "Temporary boost window during college admission peaks." },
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
