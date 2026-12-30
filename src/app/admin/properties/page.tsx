"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { AccommodationBadge } from "@/components/property/accommodation-badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import type { GenderPreference, Property } from "@/types/domain";
import { Input } from "@/components/ui/input";
import { useMarketplace } from "@/context/marketplace-context";
import { getStartingRent, getVerificationMeta } from "@/lib/property-utils";
import { formatINR, formatRelativeTime } from "@/lib/utils";

export default function AdminPropertiesPage() {
  const { properties, owners, verifyProperty, updateProperty, setListingStatus, deleteProperty } = useMarketplace();
  const [search, setSearch] = useState("");
  const [verFilter, setVerFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"updated" | "views" | "rent">("updated");
  const [pendingDelete, setPendingDelete] = useState<Property | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = properties
    .filter((p) => {
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.location.area.toLowerCase().includes(q);
      const matchVer = verFilter === "all" || p.verificationStatus === verFilter;
      return matchSearch && matchVer;
    })
    .sort((a, b) => {
      if (sortBy === "views") return b.viewsCount - a.viewsCount;
      if (sortBy === "rent") return getStartingRent(b) - getStartingRent(a);
      return (
        new Date(b.availability.lastUpdatedAt).getTime() -
        new Date(a.availability.lastUpdatedAt).getTime()
      );
    });

  async function handleConfirmDelete() {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      const res = await deleteProperty(pendingDelete.id);
      if (res.ok) {
        setPendingDelete(null);
      }
    } finally {
      setDeleting(false);
    }
  }

  const pendingOwner = pendingDelete ? owners.find((o) => o.id === pendingDelete.ownerId) : null;

  return (
    <AdminShell>
      <div className="space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Properties</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {filtered.length} of {properties.length} listings shown.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <div className="w-full sm:w-48">
              <Input
                placeholder="Search name or area..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter by verification"
              value={verFilter}
              onChange={(e) => setVerFilter(e.target.value)}
              className="h-11 sm:h-10 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-border-strong cursor-pointer"
            >
              <option value="all">All verification</option>
              <option value="verified">Verified</option>
              <option value="pending">Pending</option>
              <option value="changes_requested">Needs re-verification</option>
              <option value="rejected">Rejected</option>
            </select>
            <select
              aria-label="Sort properties"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "updated" | "views" | "rent")}
              className="h-11 sm:h-10 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-border-strong cursor-pointer"
            >
              <option value="updated">Sort: Last Updated</option>
              <option value="views">Sort: Views</option>
              <option value="rent">Sort: Rent</option>
            </select>
          </div>
        </header>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="No properties found"
            description="No listings match your current filter criteria."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-subtle)]">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="border-b border-border bg-surface text-xs font-semibold text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Property</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Area</th>
                  <th className="px-4 py-3">Rent</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Views</th>
                  <th className="px-4 py-3">Enquiries</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3">Last Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((p) => {
                  const owner = owners.find((o) => o.id === p.ownerId);
                  return (
                    <tr key={p.id} className="hover:bg-surface/40">
                      <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">
                        <Link href={`/property/${p.id}`} className="hover:text-primary">
                          {p.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <AccommodationBadge gender={p.gender} type={p.type} />
                          <select
                            aria-label={`Change category for ${p.name}`}
                            value={p.gender}
                            onChange={(e) =>
                              void updateProperty(p.id, { gender: e.target.value as GenderPreference })
                            }
                            className="h-7 rounded-md border border-input bg-background px-1.5 text-[11px] font-medium cursor-pointer"
                          >
                            <option value="Boys">Boys</option>
                            <option value="Girls">Girls</option>
                            <option value="Unisex">Mixed</option>
                          </select>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-secondary-text whitespace-nowrap">
                        {owner?.name ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-secondary-text whitespace-nowrap">{p.location.area}</td>
                      <td className="px-4 py-3 tabular-nums whitespace-nowrap">{formatINR(getStartingRent(p))}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge
                          variant={p.listingStatus === "active" ? "primary" : p.listingStatus === "suspended" ? "danger" : "neutral"}
                          className="capitalize"
                        >
                          {p.listingStatus}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 tabular-nums whitespace-nowrap">{p.viewsCount}</td>
                      <td className="px-4 py-3 tabular-nums whitespace-nowrap">{p.enquiriesCount}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {(() => {
                          const ver = getVerificationMeta(p.verificationStatus);
                          return (
                            <Badge variant={ver.variant}>
                              {ver.label}
                            </Badge>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {formatRelativeTime(p.availability.lastUpdatedAt)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex gap-1.5">
                          {p.verificationStatus !== "verified" && (
                            <Button size="sm" variant="success" onClick={() => void verifyProperty(p.id, "verified")}>
                              Verify
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void setListingStatus(p.id, p.listingStatus === "suspended" ? "active" : "suspended")
                            }
                          >
                            {p.listingStatus === "suspended" ? "Activate" : "Suspend"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-danger"
                            onClick={() => setPendingDelete(p)}
                          >
                            Remove
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(pendingDelete)}
        onClose={() => {
          if (!deleting) setPendingDelete(null);
        }}
        title="Remove Property?"
        description="This action permanently deletes the listing, its room records, and associated photos."
      >
        {pendingDelete && (
          <div className="space-y-4">
            <div className="rounded-lg border border-danger-border bg-danger-subtle p-3.5 text-sm space-y-1">
              <p className="font-semibold text-foreground">{pendingDelete.name}</p>
              <p className="text-xs text-secondary-text">
                Area: {pendingDelete.location.area} · Owner: {pendingOwner?.name ?? "Unknown"}
              </p>
              <p className="text-xs font-medium text-danger pt-1">
                This cannot be undone. Consider using Suspend instead if you only want to hide the listing temporarily.
              </p>
            </div>
            <div className="flex gap-2.5">
              <Button
                variant="outline"
                className="flex-1"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                loading={deleting}
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
              >
                {deleting ? "Removing..." : "Confirm Delete"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AdminShell>
  );
}
