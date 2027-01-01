"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Building2, Eye, Pause, Play, CheckCircle2, BadgeCheck, Edit, BarChart3, QrCode } from "lucide-react";
import { OwnerShell } from "@/components/owner/owner-shell";
import { QrStandeeModal } from "@/components/owner/qr-standee-modal";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PropertyImage } from "@/components/ui/property-image";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
import { getPrimaryImage, getStartingRent, getVerificationMeta } from "@/lib/property-utils";
import { isPropertyQrEligible } from "@/lib/qr-standee";
import { formatINR, formatRelativeTime } from "@/lib/utils";
import { computeListingHealth } from "@/lib/listing-health";

export default function OwnerPropertiesPage() {
  const { properties, currentOwner, setListingStatus, updateAvailability } = useMarketplace();
  const { t } = useLanguage();
  const [qrPropertyId, setQrPropertyId] = useState<string | null>(null);
  const ownerId = currentOwner.id;
  const myProperties = properties.filter((p) => p.ownerId === ownerId);

  return (
    <OwnerShell>
      <div className="space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Your Properties
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              View, edit, pause, or update availability across your listings.
            </p>
          </div>
          <Link href="/owner/properties/new" className={buttonStyles("primary", "md")}>
            <Plus className="h-4 w-4" /> Add Property
          </Link>
        </header>

        {myProperties.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="No properties listed"
            description="Add your first PG, hostel, or shared room to start receiving student enquiries."
            actionLabel="Add Property"
            actionHref="/owner/properties/new"
          />
        ) : (
          <div className="space-y-4">
            {myProperties.map((p) => {
              const img = getPrimaryImage(p);
              const health = computeListingHealth(p);
              const ver = getVerificationMeta(p.verificationStatus);
              return (
                <article
                  key={p.id}
                  className="flex flex-col sm:flex-row gap-4 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-subtle)]"
                >
                  <div className="h-36 sm:h-28 sm:w-40 shrink-0 overflow-hidden rounded-lg bg-muted">
                    <PropertyImage src={img?.url ?? ""} alt={p.name} />
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-3 min-w-0">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold text-foreground truncate">{p.name}</h2>
                          <Badge variant={ver.variant} className="gap-1">
                            {p.verificationStatus === "verified" && <BadgeCheck className="h-3 w-3" aria-hidden="true" />}
                            {ver.label}
                          </Badge>
                          <Badge
                            variant={
                              p.listingStatus === "active"
                                ? "primary"
                                : p.listingStatus === "full"
                                  ? "danger"
                                  : "neutral"
                            }
                            className="capitalize"
                          >
                            {p.listingStatus}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {p.location.area}, Coimbatore · {p.gender} · From {formatINR(getStartingRent(p))}/mo
                        </p>
                        <p className="mt-1 text-xs text-secondary-text">
                          {p.availability.availableBeds} beds available · {p.enquiriesCount} enquiries ·{" "}
                          <strong>Listing Health {health.score}%</strong> · Updated {formatRelativeTime(p.availability.lastUpdatedAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/owner/properties/${p.id}`} className={buttonStyles("outline", "sm")}>
                        <BarChart3 className="h-3.5 w-3.5" /> Analytics
                      </Link>
                      <Link href={`/property/${p.id}`} className={buttonStyles("outline", "sm")}>
                        <Eye className="h-3.5 w-3.5" /> View
                      </Link>
                      <Link href={`/owner/properties/${p.id}/edit`} className={buttonStyles("outline", "sm")}>
                        <Edit className="h-3.5 w-3.5" /> Edit
                      </Link>
                      {isPropertyQrEligible(p) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setQrPropertyId(p.id)}
                        >
                          <QrCode className="h-3.5 w-3.5" /> {t("qr.createAction")}
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => updateAvailability(p.id, 0)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark full
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setListingStatus(p.id, p.listingStatus === "paused" ? "active" : "paused")
                        }
                      >
                        {p.listingStatus === "paused" ? (
                          <>
                            <Play className="h-3.5 w-3.5" /> Resume
                          </>
                        ) : (
                          <>
                            <Pause className="h-3.5 w-3.5" /> Pause listing
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      <QrStandeeModal
        open={Boolean(qrPropertyId)}
        propertyId={qrPropertyId}
        onClose={() => setQrPropertyId(null)}
      />
    </OwnerShell>
  );
}
