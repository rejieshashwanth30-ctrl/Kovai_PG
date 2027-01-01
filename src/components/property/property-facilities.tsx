"use client";

import { FACILITY_MAP } from "@/data/facilities";
import type { FacilityKey } from "@/types/domain";
import { useLanguage } from "@/context/language-context";
import { FacilityIcon } from "@/components/ui/facility-icon";

export function PropertyFacilities({ facilities }: { facilities: FacilityKey[] }) {
  const { t } = useLanguage();
  return (
    <section aria-labelledby="facilities-heading" className="space-y-4">
      <h2 id="facilities-heading" className="text-lg font-semibold text-foreground">
        {t("property.facilitiesTitle")}
      </h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
        {facilities.map((key) => {
          const meta = FACILITY_MAP[key];
          if (!meta) return null;
          return (
            <div
              key={key}
              className="flex min-w-0 items-center gap-2.5 sm:gap-3 rounded-lg border border-border bg-surface/60 px-3 sm:px-3.5 py-3"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-background border border-border text-primary">
                <FacilityIcon facility={key} className="h-4 w-4" />
              </span>
              <span className="min-w-0 text-sm font-medium leading-snug text-foreground">{meta.label}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
