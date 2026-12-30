"use client";

import { useEffect, useState } from "react";
import { OwnerShell } from "@/components/owner/owner-shell";
import { Button } from "@/components/ui/button";
import { useMarketplace } from "@/context/marketplace-context";

export default function OwnerSettingsPage() {
  const { showToast } = useMarketplace();
  const [enquiryAlerts, setEnquiryAlerts] = useState(true);
  const [staleReminders, setStaleReminders] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/owner/settings", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed");
        return (await res.json()) as { enquiryAlerts: boolean; staleReminders: boolean };
      })
      .then((data) => {
        if (active) {
          setEnquiryAlerts(Boolean(data.enquiryAlerts));
          setStaleReminders(Boolean(data.staleReminders));
        }
      })
      .catch(() => {
        if (active) setError("Could not load your notification preferences.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave() {
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/owner/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enquiryAlerts, staleReminders }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not save preferences.");
        return;
      }
      showToast({ title: "Settings saved", variant: "success" });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <OwnerShell>
      <div className="max-w-xl space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Owner Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Control enquiry alerts and availability freshness reminders.
          </p>
        </header>

        <div className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-[var(--shadow-subtle)] space-y-4">
          <label className="flex items-start justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-foreground">Enquiry notifications</p>
              <p className="text-xs text-muted-foreground">Receive alerts when students send an enquiry.</p>
            </div>
            <input
              type="checkbox"
              checked={enquiryAlerts}
              disabled={loading || saving}
              onChange={(e) => setEnquiryAlerts(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-primary"
            />
          </label>
          <label className="flex items-start justify-between gap-4 border-t border-border pt-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-foreground">Stale availability reminders</p>
              <p className="text-xs text-muted-foreground">Remind me if bed availability is older than 14 days.</p>
            </div>
            <input
              type="checkbox"
              checked={staleReminders}
              disabled={loading || saving}
              onChange={(e) => setStaleReminders(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-primary"
            />
          </label>
          {error && (
            <p role="alert" className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-xs font-medium text-danger">
              {error}
            </p>
          )}
          <div className="pt-2">
            <Button loading={saving} disabled={loading || saving} onClick={() => void handleSave()}>
              {saving ? "Saving..." : "Save preferences"}
            </Button>
          </div>
        </div>
      </div>
    </OwnerShell>
  );
}
