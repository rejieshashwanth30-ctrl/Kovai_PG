"use client";

import Link from "next/link";
import {
  Building2,
  ShieldCheck,
  Clock,
  GraduationCap,
  MessageSquare,
  ArrowRight,
  UserCheck,
  Eye,
  Flag,
} from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { VisitorAnalyticsSection } from "@/components/admin/visitor-analytics-section";
import { StatCard } from "@/components/dashboard/stat-card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { useMarketplace } from "@/context/marketplace-context";
import { getVerificationMeta } from "@/lib/property-utils";

export default function AdminDashboardPage() {
  const { properties, owners, students, enquiries, reports, locations } = useMarketplace();

  const verifiedCount = properties.filter((p) => p.verificationStatus === "verified").length;
  const pendingQueue = properties.filter(
    (p) => p.verificationStatus === "pending" || p.verificationStatus === "changes_requested"
  );
  const totalViews = properties.reduce((sum, p) => sum + p.viewsCount, 0);
  const openReports = reports.filter((r) => r.status === "open" || r.status === "investigating").length;

  const areaCounts = locations
    .filter((l) => l.active)
    .map((loc) => ({
      name: loc.name,
      count: properties.filter((p) => p.location.area === loc.name).length,
    }))
    .filter((a) => a.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
  const maxAreaCount = Math.max(...areaCounts.map((a) => a.count), 1);

  return (
    <AdminShell>
      <div className="space-y-8">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Platform Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Control quality, verification, locations, and marketplace activity across Kovai PG.
          </p>
        </header>

        <VisitorAnalyticsSection />

        <section className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Students" value={students.length} icon={<GraduationCap className="h-4 w-4" />} />
          <StatCard label="Total Owners" value={owners.length} icon={<UserCheck className="h-4 w-4" />} />
          <StatCard label="Total Properties" value={properties.length} icon={<Building2 className="h-4 w-4" />} tone="primary" />
          <StatCard label="Verified Properties" value={verifiedCount} icon={<ShieldCheck className="h-4 w-4" />} tone="success" />
          <StatCard label="Pending Verification" value={pendingQueue.length} icon={<Clock className="h-4 w-4" />} tone="warning" />
          <StatCard label="Total Enquiries" value={enquiries.length} icon={<MessageSquare className="h-4 w-4" />} />
          <StatCard label="Total Views" value={totalViews.toLocaleString("en-IN")} icon={<Eye className="h-4 w-4" />} />
          <StatCard label="Reported Listings" value={openReports} icon={<Flag className="h-4 w-4" />} tone={openReports > 0 ? "warning" : "default"} />
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-border bg-card shadow-[var(--shadow-subtle)] overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="text-sm font-semibold text-foreground">Verification Queue</h2>
              <Link href="/admin/verification" className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1">
                Review all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="divide-y divide-border">
              {pendingQueue.length === 0 ? (
                <p className="p-5 text-sm text-muted-foreground">All listings are verified.</p>
              ) : (
                pendingQueue.map((p) => {
                  const ver = getVerificationMeta(p.verificationStatus);
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{p.name}</p>
                        <p className="text-xs text-muted-foreground">{p.location.area} · {p.type}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={ver.variant}>
                          {ver.label}
                        </Badge>
                        <Link href="/admin/verification" className={buttonStyles("outline", "sm")}>
                          Inspect
                        </Link>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-subtle)] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Supply by Locality</h2>
              <Link href="/admin/locations" className="text-xs font-semibold text-primary hover:underline">
                Manage areas
              </Link>
            </div>
            {areaCounts.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active listings by locality yet.</p>
            ) : (
              <div className="space-y-3">
                {areaCounts.map((area) => (
                  <div key={area.name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-foreground">{area.name}</span>
                      <span className="text-muted-foreground tabular-nums">{area.count} listings</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.round((area.count / maxAreaCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
