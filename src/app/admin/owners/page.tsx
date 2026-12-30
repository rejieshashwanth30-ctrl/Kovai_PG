"use client";

import { useState } from "react";
import { BadgeCheck, UserCheck } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";
import type { Owner } from "@/types/domain";

export default function AdminOwnersPage() {
  const { owners, properties, setOwnerStatus } = useMarketplace();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmSuspend, setConfirmSuspend] = useState<Owner | null>(null);

  async function handleStatusChange(owner: Owner, nextStatus: "active" | "suspended") {
    if (busyId) return;
    setBusyId(owner.id);
    try {
      const res = await setOwnerStatus(owner.id, nextStatus);
      if (res.ok && confirmSuspend?.id === owner.id) {
        setConfirmSuspend(null);
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AdminShell>
      <div className="space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Owners</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage registered property hosts and review activity status. Suspension persists in the database and immediately blocks owner mutations.
          </p>
        </header>

        {owners.length === 0 ? (
          <EmptyState
            icon={<UserCheck className="h-6 w-6" />}
            title="No owners found"
            description="Registered property owners will appear here once they create an account."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-subtle)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface text-xs font-semibold text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Listings</th>
                  <th className="px-4 py-3">Response Rate</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {owners.map((o) => {
                  const count = properties.filter((p) => p.ownerId === o.id).length;
                  const isBusy = busyId === o.id;
                  return (
                    <tr key={o.id}>
                      <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {o.name}
                          {o.verified && <BadgeCheck className="h-4 w-4 text-success" />}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground tabular-nums whitespace-nowrap">{o.maskedPhone}</td>
                      <td className="px-4 py-3 tabular-nums">{count}</td>
                      <td className="px-4 py-3 tabular-nums">{o.responseRatePercent}%</td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={o.status === "active" ? "success" : o.status === "suspended" ? "danger" : "warning"}
                          className="capitalize"
                        >
                          {o.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          loading={isBusy}
                          disabled={isBusy}
                          onClick={() => {
                            if (o.status === "suspended") {
                              void handleStatusChange(o, "active");
                            } else {
                              setConfirmSuspend(o);
                            }
                          }}
                        >
                          {o.status === "suspended" ? "Activate" : "Suspend"}
                        </Button>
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
        open={Boolean(confirmSuspend)}
        onClose={() => {
          if (!busyId) setConfirmSuspend(null);
        }}
        title="Suspend Owner Account?"
        description="Suspended owners are blocked from creating listings, editing properties, uploading photos, or replying to enquiries."
      >
        {confirmSuspend && (
          <div className="space-y-4">
            <div className="rounded-lg border border-warning-border bg-warning-subtle p-3.5 text-sm">
              <p className="font-semibold text-foreground">{confirmSuspend.name}</p>
              <p className="text-xs text-secondary-text mt-0.5">{confirmSuspend.maskedPhone}</p>
            </div>
            <div className="flex gap-2.5">
              <Button
                variant="outline"
                className="flex-1"
                disabled={Boolean(busyId)}
                onClick={() => setConfirmSuspend(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                loading={busyId === confirmSuspend.id}
                disabled={Boolean(busyId)}
                onClick={() => void handleStatusChange(confirmSuspend, "suspended")}
              >
                Suspend Owner
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AdminShell>
  );
}
