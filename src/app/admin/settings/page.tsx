"use client";

import { useState } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMarketplace } from "@/context/marketplace-context";

export default function AdminSettingsPage() {
  const { showToast } = useMarketplace();
  const [staleDays, setStaleDays] = useState("14");
  const [cityLabel, setCityLabel] = useState("Coimbatore");

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    showToast({
      title: "Settings updated",
      description: `Stale warning threshold set to ${staleDays} days.`,
      variant: "success",
    });
  }

  return (
    <AdminShell>
      <div className="max-w-xl space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Trust and marketplace configuration defaults.
          </p>
        </header>

        <form onSubmit={handleSave} className="rounded-xl border border-border bg-card p-6 space-y-4">
          <Input
            label="Primary Marketplace City"
            value={cityLabel}
            onChange={(e) => setCityLabel(e.target.value)}
          />
          <Input
            type="number"
            label="Stale Availability Warning (days)"
            value={staleDays}
            onChange={(e) => setStaleDays(e.target.value)}
            hint="Listings older than this show 'Availability may be outdated'."
          />
          <Button type="submit">Save Settings</Button>
        </form>
      </div>
    </AdminShell>
  );
}
