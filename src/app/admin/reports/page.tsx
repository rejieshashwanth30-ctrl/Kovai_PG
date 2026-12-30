"use client";

import { Flag } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";
import { formatRelativeTime } from "@/lib/utils";

export default function AdminReportsPage() {
  const { reports, updateReportStatus, setListingStatus } = useMarketplace();

  return (
    <AdminShell>
      <div className="space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review student flags and automated staleness checks.
          </p>
        </header>

        {reports.length === 0 ? (
          <EmptyState
            icon={<Flag className="h-6 w-6" />}
            title="No open reports"
            description="Reported listings will appear here for moderation."
          />
        ) : (
          <div className="space-y-4">
            {reports.map((rep) => (
              <article key={rep.id} className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-subtle)] space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-foreground">{rep.propertyName}</h2>
                    <p className="text-xs text-muted-foreground">
                      {rep.area} · Reported by {rep.reportedBy} · {formatRelativeTime(rep.createdAt)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      rep.status === "open"
                        ? "danger"
                        : rep.status === "investigating"
                          ? "warning"
                          : "success"
                    }
                    className="capitalize self-start"
                  >
                    {rep.status === "investigating" ? "Under Review" : rep.status}
                  </Badge>
                </div>

                <div className="rounded-lg border border-border bg-surface p-3 text-sm">
                  <p className="font-semibold text-foreground">{rep.reason}</p>
                  {rep.details?.trim() && (
                    <p className="mt-1 text-xs text-secondary-text">{rep.details}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {rep.status === "open" && (
                    <Button variant="outline" size="sm" onClick={() => void updateReportStatus(rep.id, "investigating")}>
                      Mark Under Review
                    </Button>
                  )}
                  {rep.status !== "resolved" && (
                    <Button size="sm" onClick={() => void updateReportStatus(rep.id, "resolved")}>
                      Resolve
                    </Button>
                  )}
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={async () => {
                      await setListingStatus(rep.propertyId, "suspended");
                      await updateReportStatus(rep.id, "resolved");
                    }}
                  >
                    Suspend Listing
                  </Button>
                  {rep.status !== "dismissed" && (
                    <Button variant="ghost" size="sm" onClick={() => void updateReportStatus(rep.id, "dismissed")}>
                      Dismiss
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
