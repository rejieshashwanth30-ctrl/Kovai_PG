"use client";

import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMarketplace } from "@/context/marketplace-context";
import { DEMO_COLLEGES } from "@/data/locations";
import { formatShortDate } from "@/lib/utils";

export default function AdminStudentsPage() {
  const { students, setStudentStatus } = useMarketplace();

  return (
    <AdminShell>
      <div className="space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Students</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Registered student accounts (private contact data remains protected).
          </p>
        </header>

        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">College</th>
                <th className="px-4 py-3">Preferred Area</th>
                <th className="px-4 py-3">Enquiries</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {students.map((s) => {
                const col = DEMO_COLLEGES.find((c) => c.id === s.collegeId);
                const status = s.status ?? "active";
                return (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">{s.name}</td>
                    <td className="px-4 py-3 text-secondary-text whitespace-nowrap">{col?.shortName ?? "—"}</td>
                    <td className="px-4 py-3 text-secondary-text whitespace-nowrap">{s.preferredArea ?? "Any"}</td>
                    <td className="px-4 py-3 tabular-nums">{s.enquiriesCount}</td>
                    <td className="px-4 py-3">
                      <Badge variant={status === "active" ? "success" : "danger"} className="capitalize">
                        {status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{formatShortDate(s.joinedAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setStudentStatus(s.id, status === "suspended" ? "active" : "suspended")}
                      >
                        {status === "suspended" ? "Activate" : "Suspend"}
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
