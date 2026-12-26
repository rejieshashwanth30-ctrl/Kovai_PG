"use client";

import { useState } from "react";
import { MessageSquare, Phone, MessageCircle } from "lucide-react";
import { OwnerShell } from "@/components/owner/owner-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";
import { formatRelativeTime, formatShortDate } from "@/lib/utils";
import type { EnquiryStatus } from "@/types/domain";

function normalizeStudentPhone(raw: string | null | undefined): string | null {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length < 10) return null;
  if (digits.length === 10) return `91${digits}`;
  return digits.slice(0, 15);
}

export default function OwnerEnquiriesPage() {
  const { currentOwner, enquiries, updateEnquiryStatus } = useMarketplace();
  const [filter, setFilter] = useState<"all" | EnquiryStatus>("all");
  const ownerId = currentOwner.id;
  const all = enquiries.filter((e) => e.ownerId === ownerId);
  const list = filter === "all" ? all : all.filter((e) => e.status === filter);

  return (
    <OwnerShell>
      <div className="space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Enquiries</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Respond promptly to student enquiries to maintain your response rate.
          </p>
        </header>

        <Tabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: all.length },
            { value: "sent", label: "New", count: all.filter((e) => e.status === "sent").length },
            { value: "viewed", label: "Viewed", count: all.filter((e) => e.status === "viewed").length },
            { value: "contacted", label: "Contacted", count: all.filter((e) => e.status === "contacted").length },
            { value: "closed", label: "Closed", count: all.filter((e) => e.status === "closed").length },
          ]}
        />

        {list.length === 0 ? (
          <EmptyState
            icon={<MessageSquare className="h-6 w-6" />}
            title="No enquiries in this status"
            description="Student enquiries sent via 'I'm Interested' will appear here."
          />
        ) : (
          <div className="space-y-4">
            {list.map((enq) => {
              const phoneDigits = normalizeStudentPhone(enq.studentPhone);
              const waHref = phoneDigits
                ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(
                    `Hi ${enq.studentName}, thanks for your enquiry on Kovai PG about ${enq.roomTypeLabel} at ${enq.propertyName}.`
                  )}`
                : null;
              return (
                <article key={enq.id} className="rounded-xl border border-border bg-card p-5 space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h2 className="text-base font-semibold text-foreground">{enq.studentName}</h2>
                      <p className="text-xs text-muted-foreground">
                        {enq.propertyName} · {enq.roomTypeLabel} · Move-in {formatShortDate(enq.preferredMoveInDate)} ·{" "}
                        {formatRelativeTime(enq.createdAt)}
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
                      {enq.status === "sent" ? "New" : enq.status}
                    </Badge>
                  </div>

                  <p className="rounded-lg bg-surface border border-border px-3.5 py-2.5 text-sm text-secondary-text">
                    &ldquo;{enq.message}&rdquo;
                  </p>

                  {!phoneDigits && (
                    <p className="text-[11px] text-muted-foreground">
                      This student has not added a phone number yet. Use <strong>Mark Contacted</strong> to send an in-app update.
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    {phoneDigits ? (
                      <a
                        href={`tel:+${phoneDigits}`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-background px-3 text-xs font-medium hover:bg-surface"
                      >
                        <Phone className="h-3.5 w-3.5" /> Call Student
                      </a>
                    ) : null}
                    {waHref ? (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-background px-3 text-xs font-medium hover:bg-surface"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Student
                      </a>
                    ) : null}
                    {enq.status === "sent" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => updateEnquiryStatus(enq.id, "viewed", "Enquiry viewed by owner")}
                      >
                        Mark Viewed
                      </Button>
                    )}
                    {enq.status !== "contacted" && enq.status !== "closed" && (
                      <Button
                        size="sm"
                        onClick={() =>
                          updateEnquiryStatus(enq.id, "contacted", "Owner responded regarding room availability")
                        }
                      >
                        Mark Contacted
                      </Button>
                    )}
                    {enq.status !== "closed" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => updateEnquiryStatus(enq.id, "closed", "Enquiry closed by owner")}
                      >
                        Close
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </OwnerShell>
  );
}
