"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, ExternalLink } from "lucide-react";
import { OwnerShell } from "@/components/owner/owner-shell";
import { Button, buttonStyles } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useMarketplace } from "@/context/marketplace-context";

export default function OwnerProfilePage() {
  const { currentOwner, updateOwnerProfile } = useMarketplace();
  const owner = currentOwner;
  const [name, setName] = useState(owner.name);
  const [area, setArea] = useState(owner.area ?? "");
  const [bio, setBio] = useState(owner.bio ?? "");
  const [responseTimeLabel, setResponseTimeLabel] = useState(owner.responseTimeLabel);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(owner.name);
    setArea(owner.area ?? "");
    setBio(owner.bio ?? "");
    setResponseTimeLabel(owner.responseTimeLabel);
  }, [owner.id, owner.name, owner.area, owner.bio, owner.responseTimeLabel]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await updateOwnerProfile(owner.id, {
        name: name.trim(),
        area: area.trim() || undefined,
        bio: bio.trim() || undefined,
        responseTimeLabel: responseTimeLabel.trim(),
      });
    } finally {
      setSaving(false);
    }
  }

  const memberYear = owner.memberSince ? new Date(owner.memberSince).getFullYear() : null;

  return (
    <OwnerShell>
      <div className="max-w-xl space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-5">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                Edit Owner Profile
              </h1>
              {owner.verified && (
                <Badge variant="success" className="gap-1">
                  <BadgeCheck className="h-3.5 w-3.5" /> Verified
                </Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {memberYear ? `Member since ${memberYear} · ` : ""}
              {owner.responseRatePercent}% response rate
            </p>
          </div>
          {owner.id && (
            <Link
              href={`/owners/${owner.id}`}
              className={buttonStyles("outline", "sm", "gap-1.5 shrink-0")}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View Public Profile
            </Link>
          )}
        </header>

        <form onSubmit={handleSave} className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-[var(--shadow-subtle)] space-y-4">
          <Input
            label="Display name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Primary area (public)"
            placeholder="e.g. Peelamedu"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            hint="Shown on your public Owner Profile alongside your active listings."
          />
          <Textarea
            label="About / Bio (public)"
            placeholder="Briefly introduce yourself and the types of student stays you manage in Coimbatore."
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={500}
          />
          <Input
            label="Account email (private)"
            value={owner.email}
            disabled
            hint="Never shown publicly on your profile or listings."
          />
          <Input
            label="Masked public number"
            value={owner.maskedPhone}
            disabled
            hint="Full number stays hidden from public listings."
          />
          <Input
            label="Expected response time"
            value={responseTimeLabel}
            onChange={(e) => setResponseTimeLabel(e.target.value)}
          />
          <Button type="submit" loading={saving} disabled={saving}>
            {saving ? "Saving..." : "Save owner profile"}
          </Button>
        </form>
      </div>
    </OwnerShell>
  );
}
