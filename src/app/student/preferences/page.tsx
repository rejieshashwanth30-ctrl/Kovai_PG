"use client";

import { useEffect, useState } from "react";
import { StudentShell } from "@/components/student/student-shell";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { useMarketplace } from "@/context/marketplace-context";
import { DEMO_COLLEGES } from "@/data/locations";
import { FACILITIES } from "@/data/facilities";
import type { FacilityKey, GenderPreference, SharingType } from "@/types/domain";

export default function StudentPreferencesPage() {
  const { currentStudent, locations, updateStudentProfile } = useMarketplace();
  const [collegeId, setCollegeId] = useState(currentStudent.collegeId ?? "");
  const [preferredArea, setPreferredArea] = useState(currentStudent.preferredArea ?? "");
  const [gender, setGender] = useState<GenderPreference>(currentStudent.gender ?? "Boys");
  const [budgetMin, setBudgetMin] = useState(currentStudent.budgetMin ?? 5000);
  const [budgetMax, setBudgetMax] = useState(currentStudent.budgetMax ?? 8500);
  const [preferredSharing, setPreferredSharing] = useState<SharingType>(currentStudent.preferredSharing ?? 2);
  const [requiredFacilities, setRequiredFacilities] = useState<FacilityKey[]>(
    currentStudent.requiredFacilities ?? ["wifi", "food"]
  );

  useEffect(() => {
    setCollegeId(currentStudent.collegeId ?? "");
    setPreferredArea(currentStudent.preferredArea ?? "");
    setGender(currentStudent.gender ?? "Boys");
    setBudgetMin(currentStudent.budgetMin ?? 5000);
    setBudgetMax(currentStudent.budgetMax ?? 8500);
    setPreferredSharing(currentStudent.preferredSharing ?? 2);
    setRequiredFacilities(currentStudent.requiredFacilities ?? ["wifi", "food"]);
  }, [
    currentStudent.id,
    currentStudent.collegeId,
    currentStudent.preferredArea,
    currentStudent.gender,
    currentStudent.budgetMin,
    currentStudent.budgetMax,
    currentStudent.preferredSharing,
    currentStudent.requiredFacilities,
  ]);

  function toggleFacility(key: FacilityKey) {
    setRequiredFacilities((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    updateStudentProfile({
      collegeId,
      preferredArea,
      gender,
      budgetMin,
      budgetMax,
      preferredSharing,
      requiredFacilities,
    });
  }

  return (
    <StudentShell>
      <div className="max-w-2xl space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Accommodation Preferences
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            We use your college and budget to highlight distances and tailor recommendations.
          </p>
        </header>

        <form onSubmit={handleSave} className="rounded-xl border border-border bg-card p-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Preferred college" value={collegeId} onChange={(e) => setCollegeId(e.target.value)}>
              <option value="">Any college</option>
              {DEMO_COLLEGES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortName} — {c.area}
                </option>
              ))}
            </Select>
            <Select label="Preferred locality" value={preferredArea} onChange={(e) => setPreferredArea(e.target.value)}>
              <option value="">Any Coimbatore area</option>
              {locations.filter((l) => l.active).map((loc) => (
                <option key={loc.id} value={loc.name}>{loc.name}</option>
              ))}
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Gender"
              value={gender}
              onChange={(e) => setGender(e.target.value as GenderPreference)}
            >
              <option value="Boys">Boys</option>
              <option value="Girls">Girls</option>
              <option value="Unisex">Unisex</option>
            </Select>
            <Input
              type="number"
              label="Min budget (₹)"
              value={budgetMin}
              onChange={(e) => setBudgetMin(Number(e.target.value))}
            />
            <Input
              type="number"
              label="Max budget (₹)"
              value={budgetMax}
              onChange={(e) => setBudgetMax(Number(e.target.value))}
            />
          </div>

          <Select
            label="Preferred sharing"
            value={preferredSharing}
            onChange={(e) => setPreferredSharing(Number(e.target.value) as SharingType)}
          >
            <option value={1}>Single Occupancy</option>
            <option value={2}>2 Sharing</option>
            <option value={3}>3 Sharing</option>
            <option value={4}>4+ Sharing</option>
          </Select>

          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">Must-have facilities</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {FACILITIES.map((f) => (
                <label
                  key={f.key}
                  className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium cursor-pointer hover:bg-surface"
                >
                  <input
                    type="checkbox"
                    checked={requiredFacilities.includes(f.key)}
                    onChange={() => toggleFacility(f.key)}
                    className="h-3.5 w-3.5 accent-primary"
                  />
                  <span>{f.shortLabel}</span>
                </label>
              ))}
            </div>
          </div>

          <Button type="submit">Save preferences</Button>
        </form>
      </div>
    </StudentShell>
  );
}
