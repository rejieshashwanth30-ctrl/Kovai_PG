"use client";

import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";
import { DEMO_COLLEGES } from "@/data/locations";
import { formatShortDate } from "@/lib/utils";
import type { Student } from "@/types/domain";

export default function AdminStudentsPage() {
  const { students, setStudentStatus } = useMarketplace();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmSuspend, setConfirmSuspend] = useState<Student | null>(null);

  async function handleStatusChange(student: Student, nextStatus: "active" | "suspended") {
    if (busyId) return;
    setBusyId(student.id);
    try {
      const res = await setStudentStatus(student.id, nextStatus);
      if (res.ok && confirmSuspend?.id === student.id) {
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
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Students</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Registered student accounts (private contact data remains protected). Suspension persists in the database and blocks protected actions.
          </p>
        </header>

        {students.length === 0 ? (
          <EmptyState
            icon={<GraduationCap className="h-6 w-6" />}
            title="No students found"
            description="Registered student accounts will appear here as users sign up."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-subtle)]">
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
                  const isBusy = busyId === s.id;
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
                          loading={isBusy}
                          disabled={isBusy}
                          onClick={() => {
                            if (status === "suspended") {
                              void handleStatusChange(s, "active");
                            } else {
                              setConfirmSuspend(s);
                            }
                          }}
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
        )}
      </div>

      <Modal
        open={Boolean(confirmSuspend)}
        onClose={() => {
          if (!busyId) setConfirmSuspend(null);
        }}
        title="Suspend Student Account?"
        description="Suspended students are blocked from submitting enquiries, reviews, reports, saves, or preference changes."
      >
        {confirmSuspend && (
          <div className="space-y-4">
            <div className="rounded-lg border border-warning-border bg-warning-subtle p-3.5 text-sm">
              <p className="font-semibold text-foreground">{confirmSuspend.name}</p>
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
                Suspend Student
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AdminShell>
  );
}
