"use client";

import { BadgeCheck } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMarketplace } from "@/context/marketplace-context";

export default function AdminOwnersPage() {
  const { owners, properties, setOwnerStatus } = useMarketplace();

  return (
    <AdminShell>
      <div className="space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Owners</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage registered property hosts and review activity status.
          </p>
        </header>

        <div className="overflow-x-auto rounded-xl border border-border bg-card">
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
                        onClick={() =>
                          setOwnerStatus(o.id, o.status === "suspended" ? "active" : "suspended")
                        }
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
      </div>
    </AdminShell>
  );
}
