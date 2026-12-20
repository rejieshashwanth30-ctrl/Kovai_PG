"use client";

import { useEffect, useState } from "react";
import { BadgeCheck } from "lucide-react";
import { OwnerShell } from "@/components/owner/owner-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useMarketplace } from "@/context/marketplace-context";

export default function OwnerProfilePage() {
  const { currentOwner, updateOwnerProfile } = useMarketplace();
  const owner = currentOwner;
  const [name, setName] = useState(owner.name);
  const [email, setEmail] = useState(owner.email);
  const [responseTimeLabel, setResponseTimeLabel] = useState(owner.responseTimeLabel);

  useEffect(() => {
    setName(owner.name);
    setEmail(owner.email);
    setResponseTimeLabel(owner.responseTimeLabel);
  }, [owner.id, owner.name, owner.email, owner.responseTimeLabel]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    updateOwnerProfile(owner.id, { name, email, responseTimeLabel });
  }

  return (
    <OwnerShell>
      <div className="max-w-xl space-y-6">
        <header className="border-b border-border pb-5">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Owner Profile</h1>
            {owner.verified && (
              <Badge variant="success" className="gap-1">
                <BadgeCheck className="h-3.5 w-3.5" /> Verified
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Member since {new Date(owner.memberSince).getFullYear()} · {owner.responseRatePercent}% response rate
          </p>
        </header>

        <form onSubmit={handleSave} className="rounded-xl border border-border bg-card p-6 space-y-4">
          <Input label="Display name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input type="email" label="Contact email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input label="Masked public number" value={owner.maskedPhone} disabled hint="Full number stays hidden from public listings." />
          <Input
            label="Expected response time"
            value={responseTimeLabel}
            onChange={(e) => setResponseTimeLabel(e.target.value)}
          />
          <Button type="submit">Save owner profile</Button>
        </form>
      </div>
    </OwnerShell>
  );
}
