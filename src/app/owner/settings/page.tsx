"use client";

import { useState } from "react";
import { OwnerShell } from "@/components/owner/owner-shell";
import { Button } from "@/components/ui/button";
import { useMarketplace } from "@/context/marketplace-context";

export default function OwnerSettingsPage() {
  const { showToast } = useMarketplace();
  const [enquiryAlerts, setEnquiryAlerts] = useState(true);
  const [staleReminders, setStaleReminders] = useState(true);

  return (
    <OwnerShell>
      <div className="max-w-xl space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Owner Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Control enquiry alerts and availability freshness reminders.
          </p>
        </header>

        <div className="rounded-xl border border-border bg-card p-6 space-y-4">
          <label className="flex items-start justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-foreground">Enquiry notifications</p>
              <p className="text-xs text-muted-foreground">Receive alerts when students send an enquiry.</p>
            </div>
            <input
              type="checkbox"
              checked={enquiryAlerts}
              onChange={(e) => setEnquiryAlerts(e.target.checked)}
              className="mt-1 h-4 w-4 accent-primary"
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
              onChange={(e) => setStaleReminders(e.target.checked)}
              className="mt-1 h-4 w-4 accent-primary"
            />
          </label>
          <div className="pt-2">
            <Button onClick={() => showToast({ title: "Settings saved", variant: "success" })}>
              Save preferences
            </Button>
          </div>
        </div>
      </div>
    </OwnerShell>
  );
}
