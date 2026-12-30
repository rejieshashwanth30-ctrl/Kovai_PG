"use client";

import Link from "next/link";
import { MessageSquare, CheckCircle2, Eye, Send, XCircle } from "lucide-react";
import { StudentShell } from "@/components/student/student-shell";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";
import { cn, formatRelativeTime, formatShortDate } from "@/lib/utils";
import type { EnquiryStatus } from "@/types/domain";

const STATUS_ICON: Record<EnquiryStatus, React.ComponentType<{ className?: string }>> = {
  sent: Send,
  viewed: Eye,
  contacted: CheckCircle2,
  closed: XCircle,
};

export default function StudentEnquiriesPage() {
  const { enquiries, currentStudent } = useMarketplace();
  const myEnquiries = enquiries.filter((e) => e.studentId === currentStudent.id);

  return (
    <StudentShell>
      <div className="space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">My Enquiries</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track owner responses and visit updates in chronological order.
          </p>
        </header>

        {myEnquiries.length === 0 ? (
          <EmptyState
            icon={<MessageSquare className="h-6 w-6" />}
            title="No enquiries yet"
            description="When you express interest in a PG, you can track the owner's response here."
            actionLabel="Explore PGs"
            actionHref="/explore"
          />
        ) : (
          <div className="space-y-4">
            {myEnquiries.map((enq) => (
              <article
                key={enq.id}
                className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-subtle)] space-y-4"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <Link
                      href={`/property/${enq.propertyId}`}
                      className="text-base font-semibold text-foreground hover:text-primary"
                    >
                      {enq.propertyName}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {enq.propertyArea} · {enq.roomTypeLabel} · Move-in{" "}
                      {formatShortDate(enq.preferredMoveInDate)}
                    </p>
                    {(enq.budget || enq.occupants || enq.foodPreference || enq.acPreference) && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-secondary-text">
                        {enq.budget ? (
                          <span className="rounded bg-muted px-2 py-0.5 font-medium">
                            Budget: ₹{enq.budget.toLocaleString("en-IN")}/mo
                          </span>
                        ) : null}
                        {enq.occupants ? (
                          <span className="rounded bg-muted px-2 py-0.5 font-medium">
                            {enq.occupants} {enq.occupants === 1 ? "occupant" : "occupants"}
                          </span>
                        ) : null}
                        {enq.foodPreference ? (
                          <span className="rounded bg-muted px-2 py-0.5 capitalize font-medium">
                            Food: {enq.foodPreference.replace("_", " ")}
                          </span>
                        ) : null}
                        {enq.acPreference ? (
                          <span className="rounded bg-muted px-2 py-0.5 capitalize font-medium">
                            AC: {enq.acPreference.replace("_", " ")}
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>
                  <Badge
                    variant={
                      enq.status === "contacted"
                        ? "success"
                        : enq.status === "viewed"
                          ? "primary"
                          : enq.status === "closed"
                            ? "neutral"
                            : "warning"
                    }
                    className="capitalize self-start"
                  >
                    {enq.status}
                  </Badge>
                </div>

                {enq.message?.trim() && (
                  <p className="rounded-lg bg-surface border border-border px-3.5 py-2.5 text-sm text-secondary-text">
                    &ldquo;{enq.message}&rdquo;
                  </p>
                )}

                {/* Timeline */}
                <ol className="space-y-2.5 border-l-2 border-border pl-4 ml-1.5">
                  {enq.timeline.map((step, i) => {
                    const Icon = STATUS_ICON[step.status];
                    const isLatest = i === enq.timeline.length - 1;
                    return (
                      <li key={`${enq.id}-${i}`} className="relative">
                        <span
                          className={cn(
                            "absolute -left-[25px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full border",
                            isLatest
                              ? "bg-primary text-white border-primary"
                              : "bg-background text-muted-foreground border-border-strong"
                          )}
                        >
                          <Icon className="h-2.5 w-2.5" aria-hidden="true" />
                        </span>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="text-xs font-medium text-foreground">{step.note}</p>
                          <span className="text-[11px] text-muted-foreground">
                            {formatRelativeTime(step.timestamp)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </article>
            ))}
          </div>
        )}
      </div>
    </StudentShell>
  );
}
