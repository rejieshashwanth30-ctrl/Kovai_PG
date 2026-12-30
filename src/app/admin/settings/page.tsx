"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMarketplace } from "@/context/marketplace-context";

export default function AdminSettingsPage() {
  const { showToast } = useMarketplace();
  const [staleDays, setStaleDays] = useState("14");
  const [cityLabel, setCityLabel] = useState("Coimbatore");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/settings", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed");
        return (await res.json()) as { cityLabel: string; staleAvailabilityDays: number };
      })
      .then((data) => {
        if (active) {
          setCityLabel(data.cityLabel);
          setStaleDays(String(data.staleAvailabilityDays));
        }
      })
      .catch(() => {
        if (active) setError("Could not load platform settings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError("");
    const days = Number(staleDays);
    if (!Number.isInteger(days) || days < 1 || days > 180) {
      setError("Stale availability threshold must be between 1 and 180 days.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cityLabel: cityLabel.trim(),
          staleAvailabilityDays: days,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        cityLabel?: string;
        staleAvailabilityDays?: number;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Could not save settings.");
        return;
      }
      if (data.cityLabel) setCityLabel(data.cityLabel);
      if (typeof data.staleAvailabilityDays === "number") setStaleDays(String(data.staleAvailabilityDays));
      showToast({
        title: "Settings saved",
        description: `Stale warning threshold set to ${days} days.`,
        variant: "success",
      });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell>
      <div className="max-w-xl space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Trust and marketplace configuration persisted in Neon PostgreSQL.
          </p>
        </header>

        <form onSubmit={handleSave} className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-[var(--shadow-subtle)] space-y-4">
          <Input
            label="Primary Marketplace City"
            value={cityLabel}
            onChange={(e) => setCityLabel(e.target.value)}
            disabled={loading || saving}
            required
          />
          <Input
            type="number"
            min={1}
            max={180}
            label="Stale Availability Warning (days)"
            value={staleDays}
            onChange={(e) => setStaleDays(e.target.value)}
            hint="Listings older than this show 'Availability may be outdated'."
            disabled={loading || saving}
            required
          />
          {error && (
            <p role="alert" className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-xs font-medium text-danger">
              {error}
            </p>
          )}
          <Button type="submit" loading={saving} disabled={loading || saving}>
            {saving ? "Saving..." : "Save Settings"}
          </Button>
        </form>
      </div>
    </AdminShell>
  );
}
