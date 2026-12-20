"use client";

import { useState } from "react";
import { Clock, AlertTriangle, Minus, Plus } from "lucide-react";
import { OwnerShell } from "@/components/owner/owner-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useMarketplace } from "@/context/marketplace-context";
import { formatRelativeTime, isAvailabilityStale } from "@/lib/utils";

export default function OwnerAvailabilityPage() {
  const { properties, currentOwner, updateAvailability } = useMarketplace();
  const ownerId = currentOwner.id;
  const myProperties = properties.filter((p) => p.ownerId === ownerId);
  const [drafts, setDrafts] = useState<Record<string, number>>({});

  function getValue(id: string, fallback: number) {
    return typeof drafts[id] === "number" ? drafts[id] : fallback;
  }

  function setValue(id: string, val: number) {
    setDrafts((prev) => ({ ...prev, [id]: Math.max(0, val) }));
  }

  return (
    <OwnerShell>
      <div className="space-y-6 max-w-3xl">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Update Availability
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Keep open bed counts fresh. Students who saved a full listing are notified automatically when beds reopen.
          </p>
        </header>

        <div className="space-y-4">
          {myProperties.map((p) => {
            const stale = isAvailabilityStale(p.availability.lastUpdatedAt);
            const value = getValue(p.id, p.availability.availableBeds);
            return (
              <div key={p.id} className="rounded-xl border border-border bg-card p-5 space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-foreground">{p.name}</h2>
                    <p className="text-xs text-muted-foreground">
                      {p.location.area}, Coimbatore · Total beds: {p.availability.totalBeds}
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

                {/* Room breakdown readout */}
                <div className="flex flex-wrap gap-2">
                  {p.rooms.map((r) => (
                    <span
                      key={r.id}
                      className="rounded-md bg-surface border border-border px-2.5 py-1 text-xs text-secondary-text"
                    >
                      {r.label}: <strong className="text-foreground">{r.availableBeds}/{r.totalBeds}</strong> open
                    </span>
                  ))}
                </div>

                {stale && (
                  <div className="flex items-center gap-2 rounded-lg border border-warning-border bg-warning-subtle px-3 py-2 text-xs text-warning">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>Availability may be outdated — update below to maintain student trust.</span>
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-border pt-4">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-medium text-foreground">Available:</span>
                    <div className="inline-flex items-center rounded-lg border border-border-strong bg-background overflow-hidden">
                      <button
                        type="button"
                        aria-label={`Decrease available beds for ${p.name}`}
                        onClick={() => setValue(p.id, value - 1)}
                        className="flex h-9 w-9 items-center justify-center hover:bg-muted cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-10 text-center text-sm font-semibold tabular-nums">
                        {value}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase available beds for ${p.name}`}
                        onClick={() => setValue(p.id, value + 1)}
                        className="flex h-9 w-9 items-center justify-center hover:bg-muted cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      Last updated {formatRelativeTime(p.availability.lastUpdatedAt)}
                    </span>
                    <Button size="sm" onClick={() => updateAvailability(p.id, value)}>
                      Update Availability
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </OwnerShell>
  );
}
