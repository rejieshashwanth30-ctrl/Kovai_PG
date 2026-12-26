"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, MapPin, ShieldCheck, AlertTriangle, XCircle } from "lucide-react";
import { formatRelativeTime } from "@/lib/utils";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { AccommodationBadge } from "@/components/property/accommodation-badge";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/input";
import { PropertyImage } from "@/components/ui/property-image";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";

type QueueTab = "pending" | "changes_requested" | "rejected" | "verified";

export default function AdminVerificationPage() {
  const { properties, owners, verifyProperty } = useMarketplace();
  const [activeTab, setActiveTab] = useState<QueueTab>("pending");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [history, setHistory] = useState<
    Array<{ id: string; propertyName: string; area: string; status: string; notes: string | null; createdAt: string }>
  >([]);

  async function loadHistory() {
    try {
      const res = await fetch("/api/properties/verify", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setHistory(json.verifications ?? []);
      }
    } catch {
      // Non-fatal
    }
  }

  useEffect(() => {
    void loadHistory();
  }, []);

  const counts = {
    pending: properties.filter((p) => p.verificationStatus === "pending").length,
    changes_requested: properties.filter((p) => p.verificationStatus === "changes_requested").length,
    rejected: properties.filter((p) => p.verificationStatus === "rejected").length,
    verified: properties.filter((p) => p.verificationStatus === "verified").length,
  };

  const queue = properties.filter((p) => p.verificationStatus === activeTab);

  async function handleAction(
    propertyId: string,
    status: "verified" | "changes_requested" | "rejected",
    note: string
  ) {
    if (busyId) return;
    setBusyId(propertyId);
    try {
      const res = await verifyProperty(propertyId, status, note);
      if (res.ok) await loadHistory();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AdminShell>
      <div className="space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Property Verification
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Inspect listing details, address, and photographs. The Verified badge appears publicly only after approval.
          </p>
        </header>

        <Tabs
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: "pending", label: "Pending", count: counts.pending },
            { value: "changes_requested", label: "Changes Requested", count: counts.changes_requested },
            { value: "rejected", label: "Rejected", count: counts.rejected },
            { value: "verified", label: "Verified", count: counts.verified },
          ]}
        />

        {queue.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-6 w-6 text-success" />}
            title={
              activeTab === "pending"
                ? "Pending queue is clear"
                : `No ${activeTab.replace("_", " ")} listings`
            }
            description={
              activeTab === "pending"
                ? "New owner submissions awaiting review will appear here."
                : "Listings moved to this verification state will appear here."
            }
          />
        ) : (
          <div className="space-y-5">
            {queue.map((p) => {
              const owner = owners.find((o) => o.id === p.ownerId);
              const note = notes[p.id] ?? p.verificationNote ?? "";
              const isBusy = busyId === p.id;
              return (
                <article
                  key={p.id}
                  className="rounded-xl border border-border bg-card p-5 space-y-5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-foreground">{p.name}</h2>
                        <AccommodationBadge gender={p.gender} type={p.type} />
                        <Badge
                          variant={
                            p.verificationStatus === "verified"
                              ? "success"
                              : p.verificationStatus === "rejected"
                                ? "danger"
                                : "warning"
                          }
                          className="capitalize"
                        >
                          {p.verificationStatus.replace("_", " ")}
                        </Badge>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5" />
                        {p.location.address}, {p.location.area}, Coimbatore — {p.location.pincode}
                      </p>
                      <p className="mt-1 text-xs text-secondary-text">
                        Owner: <strong>{owner?.name ?? "Unknown"}</strong> · {p.type} · {p.gender} ·{" "}
                        {p.availability.availableBeds} open beds
                      </p>
                    </div>
                  </div>

                  {/* Submitted Images */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {p.images.map((img) => (
                      <div key={img.id} className="aspect-[4/3] overflow-hidden rounded-lg border border-border bg-muted">
                        <PropertyImage src={img.url} alt={img.alt} />
                      </div>
                    ))}
                  </div>

                  <Textarea
                    label="Reviewer note (visible to owner on changes requested / rejection)"
                    placeholder="e.g. Verified exterior street view and dining area photos."
                    value={note}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [p.id]: e.target.value }))}
                  />

                  <div className="flex flex-wrap gap-2.5 border-t border-border pt-4">
                    {p.verificationStatus !== "verified" && (
                      <Button
                        variant="success"
                        size="sm"
                        loading={isBusy}
                        disabled={isBusy}
                        onClick={() =>
                          void handleAction(
                            p.id,
                            "verified",
                            note || "Approved by Kovai PG verification team."
                          )
                        }
                      >
                        <BadgeCheck className="h-4 w-4" /> Verify
                      </Button>
                    )}
                    {p.verificationStatus !== "changes_requested" && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() =>
                          void handleAction(
                            p.id,
                            "changes_requested",
                            note || "Please upload clearer room and exterior photos matching your address."
                          )
                        }
                      >
                        <AlertTriangle className="h-4 w-4 text-warning" /> Request Changes
                      </Button>
                    )}
                    {p.verificationStatus !== "rejected" && (
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={isBusy}
                        onClick={() =>
                          void handleAction(
                            p.id,
                            "rejected",
                            note || "Listing did not meet verification requirements."
                          )
                        }
                      >
                        <XCircle className="h-4 w-4" /> Reject
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Recent Verification Audit Log */}
        <section className="space-y-3 border-t border-border pt-6">
          <h2 className="text-base font-semibold text-foreground">Verification Audit Log</h2>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No verification decisions recorded yet.</p>
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border bg-card">
              {history.slice(0, 15).map((entry) => (
                <div key={entry.id} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium text-foreground">
                      {entry.propertyName} <span className="text-xs font-normal text-muted-foreground">· {entry.area}</span>
                    </p>
                    {entry.notes && <p className="text-xs text-secondary-text">{entry.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        entry.status === "verified"
                          ? "success"
                          : entry.status === "rejected"
                            ? "danger"
                            : "warning"
                      }
                      className="capitalize"
                    >
                      {entry.status.replace("_", " ")}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">{formatRelativeTime(entry.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
