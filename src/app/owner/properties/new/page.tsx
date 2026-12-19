import { OwnerShell } from "@/components/owner/owner-shell";
import { PropertyFormWizard } from "@/components/owner/property-form-wizard";

export default function AddPropertyPage() {
  return (
    <OwnerShell>
      <div className="space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Add Property
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create a clear, trustworthy listing for Coimbatore students in six quick steps.
          </p>
        </header>
        <PropertyFormWizard />
      </div>
    </OwnerShell>
  );
}
