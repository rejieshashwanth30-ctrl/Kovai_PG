"use client";

import { use } from "react";
import { OwnerShell } from "@/components/owner/owner-shell";
import { PropertyFormWizard } from "@/components/owner/property-form-wizard";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";
import { Building2 } from "lucide-react";

export default function EditPropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { properties } = useMarketplace();
  const property = properties.find((p) => p.id === id);

  return (
    <OwnerShell>
      <div className="space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Edit Property
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {property ? property.name : "Update property information"}
          </p>
        </header>
        {property ? (
          <PropertyFormWizard existingProperty={property} />
        ) : (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="Property not found"
            description="Return to your properties list to select an existing listing."
            actionLabel="Back to My Properties"
            actionHref="/owner/properties"
          />
        )}
      </div>
    </OwnerShell>
  );
}
