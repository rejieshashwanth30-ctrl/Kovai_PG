"use client";

import { MessageSquare } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";
import { formatRelativeTime } from "@/lib/utils";

export default function AdminEnquiriesPage() {
  const { enquiries } = useMarketplace();

  return (
    <AdminShell>
      <div className="space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Enquiries</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor marketplace enquiry flow between students and owners.
          </p>
        </header>

        {enquiries.length === 0 ? (
          <EmptyState
            icon={<MessageSquare className="h-6 w-6" />}
            title="No enquiries yet"
            description="Student enquiries sent on verified listings will appear here."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-subtle)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface text-xs font-semibold text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Property</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Room</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {enquiries.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">{e.propertyName}</td>
                    <td className="px-4 py-3 text-secondary-text whitespace-nowrap">{e.studentName}</td>
                    <td className="px-4 py-3 text-secondary-text whitespace-nowrap">{e.roomTypeLabel}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          e.status === "contacted"
                            ? "success"
                            : e.status === "sent"
                              ? "warning"
                              : "neutral"
                        }
                        className="capitalize"
                      >
                        {e.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      {formatRelativeTime(e.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
