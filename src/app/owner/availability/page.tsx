"use client";

import { useState } from "react";
import { BedDouble, Clock, AlertTriangle, Minus, Plus } from "lucide-react";
import { OwnerShell } from "@/components/owner/owner-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";
import { formatRelativeTime, isAvailabilityStale } from "@/lib/utils";

export default function OwnerAvailabilityPage() {
  const { properties, currentOwner, updateAvailability } = useMarketplace();
  const ownerId = currentOwner.id;
  const myProperties = properties.filter((p) => p.ownerId === ownerId);
  const [roomDrafts, setRoomDrafts] = useState<Record<string, Record<string, number>>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  function getRoomValue(propertyId: string, roomId: string, fallback: number): number {
    const val = roomDrafts[propertyId]?.[roomId];
    return typeof val === "number" ? val : fallback;
  }

  function setRoomValue(propertyId: string, roomId: string, val: number, maxBeds: number) {
    const bounded = Math.max(0, Math.min(maxBeds, val));
    setRoomDrafts((prev) => ({
      ...prev,
      [propertyId]: { ...(prev[propertyId] ?? {}), [roomId]: bounded },
    }));
  }

  async function handleSave(propertyId: string, rooms: Array<{ id: string; availableBeds: number }>) {
    setSavingId(propertyId);
    try {
      const roomUpdates = rooms.map((r) => ({
        roomId: r.id,
        availableBeds: getRoomValue(propertyId, r.id, r.availableBeds),
      }));
      const totalAvail = roomUpdates.reduce((s, r) => s + r.availableBeds, 0);
      await updateAvailability(propertyId, totalAvail, roomUpdates);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <OwnerShell>
      <div className="space-y-6 max-w-3xl">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Update Availability
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Update open beds per room type. Property totals are calculated automatically so room counts never drift.
          </p>
        </header>

        {myProperties.length === 0 ? (
          <EmptyState
            icon={<BedDouble className="h-6 w-6" />}
            title="No rooms configured yet"
            description="Add your first PG, hostel, or shared room to manage live bed availability."
            actionLabel="Add Property"
            actionHref="/owner/properties/new"
          />
        ) : (
          <div className="space-y-4">
            {myProperties.map((p) => {
              const stale = isAvailabilityStale(p.availability.lastUpdatedAt);
              const draftTotal = p.rooms.reduce(
                (sum, r) => sum + getRoomValue(p.id, r.id, r.availableBeds),
                0
              );

              return (
                <div key={p.id} className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-subtle)] space-y-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h2 className="text-base font-semibold text-foreground">{p.name}</h2>
                      <p className="text-xs text-muted-foreground">
                        {p.location.area}, Coimbatore · Total beds: {p.availability.totalBeds} · Total open after save:{" "}
                        <strong className="text-foreground">{draftTotal}</strong>
                      </p>
                    </div>
                    <Badge
                      variant={
                        p.availability.status === "full"
                          ? "danger"
                          : p.availability.status === "limited"
                            ? "warning"
                            : "success"
                      }
                      className="capitalize self-start"
                    >
                      {p.availability.status}
                    </Badge>
                  </div>

                  {stale && (
                    <div className="flex items-center gap-2 rounded-lg border border-warning-border bg-warning-subtle px-3 py-2 text-xs text-warning">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>Availability may be outdated — update below to maintain student trust.</span>
                    </div>
                  )}

                  {p.rooms.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No room types configured for this property.</p>
                  ) : (
                    <div className="divide-y divide-border rounded-lg border border-border bg-surface/50">
                      {p.rooms.map((r) => {
                        const value = getRoomValue(p.id, r.id, r.availableBeds);
                        return (
                          <div
                            key={r.id}
                            className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between px-4 py-3"
                          >
                            <div>
                              <p className="text-sm font-medium text-foreground">{r.label}</p>
                              <p className="text-xs text-muted-foreground">
                                {r.totalBeds} total {r.totalBeds === 1 ? "bed" : "beds"}
                              </p>
                            </div>
                            <div className="inline-flex items-center rounded-lg border border-border-strong bg-background overflow-hidden self-start sm:self-auto">
                              <button
                                type="button"
                                aria-label={`Decrease available beds for ${p.name} ${r.label}`}
                                onClick={() => setRoomValue(p.id, r.id, value - 1, r.totalBeds)}
                                disabled={value <= 0}
                                className="flex h-10 w-10 items-center justify-center hover:bg-muted disabled:opacity-40 cursor-pointer"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-12 text-center text-sm font-semibold tabular-nums">
                                {value}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase available beds for ${p.name} ${r.label}`}
                                onClick={() => setRoomValue(p.id, r.id, value + 1, r.totalBeds)}
                                disabled={value >= r.totalBeds}
                                className="flex h-10 w-10 items-center justify-center hover:bg-muted disabled:opacity-40 cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      Last updated {formatRelativeTime(p.availability.lastUpdatedAt)}
                    </span>
                    <Button
                      size="sm"
                      loading={savingId === p.id}
                      disabled={savingId === p.id || p.rooms.length === 0}
                      onClick={() => void handleSave(p.id, p.rooms)}
                    >
                      Save Availability
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </OwnerShell>
  );
}
