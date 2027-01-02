"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { VisitorAnalyticsSection } from "@/components/admin/visitor-analytics-section";
import { StatCard } from "@/components/dashboard/stat-card";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { Tabs } from "@/components/ui/tabs";
import { useMarketplace } from "@/context/marketplace-context";
import { getStartingRent } from "@/lib/property-utils";
import { formatINR } from "@/lib/utils";
import type { TimeSeriesPoint } from "@/lib/listing-health";

export default function AdminAnalyticsPage() {
  const { properties, reports, locations } = useMarketplace();
  const [range, setRange] = useState<"7d" | "30d" | "90d" | "all">("30d");
  const [platformSeries, setPlatformSeries] = useState<TimeSeriesPoint[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/owner/analytics?range=${encodeURIComponent(range)}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { series?: TimeSeriesPoint[] } | null) => {
        if (!cancelled && json?.series) setPlatformSeries(json.series);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [range]);

  const rents = properties.map((p) => getStartingRent(p)).filter((r) => r > 0);
  const avgRent = rents.length ? Math.round(rents.reduce((a, b) => a + b, 0) / rents.length) : 0;
  const openBeds = properties.reduce((s, p) => s + p.availability.availableBeds, 0);
  const activeCount = properties.filter((p) => p.listingStatus === "active").length;
  const verifiedPct = properties.length
    ? Math.round((properties.filter((p) => p.verificationStatus === "verified").length / properties.length) * 100)
    : 0;

  return (
    <AdminShell>
      <div className="space-y-8">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Platform Analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Marketplace activity, verification rate, and locality rent snapshots across Coimbatore.
          </p>
        </header>

        <VisitorAnalyticsSection />

        <Tabs
          value={range}
          onChange={setRange}
          options={[
            { value: "7d", label: "7 days" },
            { value: "30d", label: "30 days" },
            { value: "90d", label: "90 days" },
            { value: "all", label: "1 year" },
          ]}
        />

        <section className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <StatCard label="Verification Rate" value={`${verifiedPct}%`} tone="success" />
          <StatCard label="Active Listings" value={activeCount} tone="primary" />
          <StatCard label="Average Starting Rent" value={formatINR(avgRent)} subtext="per month" />
          <StatCard label="Open Reports" value={reports.filter((r) => r.status === "open").length} subtext={`${openBeds} open beds tracked`} />
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <TrendChart title="Property views" data={platformSeries} metric="views" color="#2442AD" />
          <TrendChart title="Student enquiries" data={platformSeries} metric="enquiries" color="#15803D" />
        </section>

        <section className="rounded-xl border border-border bg-card p-6 space-y-4">
          <h2 className="text-base font-semibold text-foreground">Rent Snapshot by Area</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs font-semibold text-muted-foreground">
                <tr>
                  <th className="py-2 pr-4">Locality</th>
                  <th className="py-2 pr-4">Listings</th>
                  <th className="py-2 pr-4">Lowest Rent</th>
                  <th className="py-2">Open Beds</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {locations
                  .filter((l) => properties.some((p) => p.location.area === l.name))
                  .map((loc) => {
                    const list = properties.filter((p) => p.location.area === loc.name);
                    const minRent = Math.min(...list.map((p) => getStartingRent(p)));
                    const beds = list.reduce((s, p) => s + p.availability.availableBeds, 0);
                    return (
                      <tr key={loc.id}>
                        <td className="py-2.5 pr-4 font-medium text-foreground">{loc.name}</td>
                        <td className="py-2.5 pr-4 tabular-nums">{list.length}</td>
                        <td className="py-2.5 pr-4 tabular-nums">{formatINR(minRent)}</td>
                        <td className="py-2.5 tabular-nums">{beds}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
