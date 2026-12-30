"use client";

import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";
import { formatRelativeTime } from "@/lib/utils";

interface ContactMsg {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  status: "new" | "read" | "resolved";
  createdAt: string;
}

export default function AdminMessagesPage() {
  const { showToast } = useMarketplace();
  const [messages, setMessages] = useState<ContactMsg[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/contact", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed");
        return (await res.json()) as { messages?: ContactMsg[] };
      })
      .then((json) => {
        if (active) setMessages(json.messages ?? []);
      })
      .catch(() => {
        if (active) setError("Could not load contact messages.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function updateStatus(id: string, status: "new" | "read" | "resolved") {
    if (busyId) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/contact/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: ContactMsg; error?: string };
      if (!res.ok || !data.message) {
        showToast({ title: "Update failed", description: data.error, variant: "danger" });
        return;
      }
      setMessages((prev) => prev.map((m) => (m.id === id ? data.message! : m)));
      showToast({ title: `Message marked ${status}`, variant: "success" });
    } catch {
      showToast({ title: "Network error", variant: "danger" });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AdminShell>
      <div className="space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Messages</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Support requests and verification inquiries submitted via the public contact form.
          </p>
        </header>

        {error && (
          <p role="alert" className="rounded-lg border border-danger-border bg-danger-subtle px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}

        {loading ? (
          <div className="space-y-4">
            {[0, 1].map((i) => (
              <div key={i} className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-subtle)] space-y-3">
                <div className="h-5 w-40 rounded skeleton-shimmer" />
                <div className="h-3.5 w-64 max-w-full rounded skeleton-shimmer" />
                <div className="h-16 w-full rounded-lg skeleton-shimmer" />
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          <EmptyState
            icon={<Mail className="h-6 w-6" />}
            title="No contact messages"
            description="Submissions from the Contact Us page will appear here."
          />
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => (
              <article key={msg.id} className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-subtle)] space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-foreground">{msg.name}</h2>
                    <p className="text-xs text-muted-foreground">
                      {msg.email} · {msg.topic} · {formatRelativeTime(msg.createdAt)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      msg.status === "new"
                        ? "warning"
                        : msg.status === "resolved"
                          ? "success"
                          : "neutral"
                    }
                    className="capitalize self-start"
                  >
                    {msg.status}
                  </Badge>
                </div>

                <p className="rounded-lg border border-border bg-surface p-3.5 text-sm text-secondary-text whitespace-pre-line">
                  {msg.message}
                </p>

                <div className="flex flex-wrap gap-2">
                  {msg.status === "new" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === msg.id}
                      onClick={() => void updateStatus(msg.id, "read")}
                    >
                      Mark Read
                    </Button>
                  )}
                  {msg.status !== "resolved" && (
                    <Button
                      size="sm"
                      disabled={busyId === msg.id}
                      onClick={() => void updateStatus(msg.id, "resolved")}
                    >
                      Resolve
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
