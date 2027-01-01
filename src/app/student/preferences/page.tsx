"use client";

import { useEffect, useState } from "react";
import { StudentShell } from "@/components/student/student-shell";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
import { DEMO_COLLEGES } from "@/data/locations";
import { FACILITIES } from "@/data/facilities";
import { SPOKEN_LANGUAGES } from "@/lib/property-features";
import { cn } from "@/lib/utils";
import type {
  FacilityKey,
  FoodPreference,
  GenderPreference,
  PreferenceStrength,
  SharingType,
  SpokenLanguage,
} from "@/types/domain";

export default function StudentPreferencesPage() {
  const { currentStudent, locations, updateStudentProfile } = useMarketplace();
  const { t } = useLanguage();
  const [collegeId, setCollegeId] = useState(currentStudent.collegeId ?? "");
  const [preferredArea, setPreferredArea] = useState(currentStudent.preferredArea ?? "");
  const [gender, setGender] = useState<GenderPreference | "">(currentStudent.gender ?? "");
  const [budgetMin, setBudgetMin] = useState(currentStudent.budgetMin ? String(currentStudent.budgetMin) : "");
  const [budgetMax, setBudgetMax] = useState(currentStudent.budgetMax ? String(currentStudent.budgetMax) : "");
  const [preferredSharing, setPreferredSharing] = useState<string>(
    currentStudent.preferredSharing ? String(currentStudent.preferredSharing) : ""
  );
  const [foodPreference, setFoodPreference] = useState<FoodPreference>(
    currentStudent.foodPreference ?? "flexible"
  );
  const [acPreference, setAcPreference] = useState<PreferenceStrength>(
    currentStudent.acPreference ?? "not_required"
  );
  const [wifiPreference, setWifiPreference] = useState<PreferenceStrength>(
    currentStudent.wifiPreference ?? "required"
  );
  const [maxDistanceKm, setMaxDistanceKm] = useState<string>(
    currentStudent.maxDistanceKm ? String(currentStudent.maxDistanceKm) : ""
  );
  const [requiredFacilities, setRequiredFacilities] = useState<FacilityKey[]>(
    currentStudent.requiredFacilities ?? []
  );
  const [preferredLanguages, setPreferredLanguages] = useState<SpokenLanguage[]>(
    currentStudent.preferredLanguages ?? []
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setCollegeId(currentStudent.collegeId ?? "");
    setPreferredArea(currentStudent.preferredArea ?? "");
    setGender(currentStudent.gender ?? "");
    setBudgetMin(currentStudent.budgetMin ? String(currentStudent.budgetMin) : "");
    setBudgetMax(currentStudent.budgetMax ? String(currentStudent.budgetMax) : "");
    setPreferredSharing(currentStudent.preferredSharing ? String(currentStudent.preferredSharing) : "");
    setFoodPreference(currentStudent.foodPreference ?? "flexible");
    setAcPreference(currentStudent.acPreference ?? "not_required");
    setWifiPreference(currentStudent.wifiPreference ?? "required");
    setMaxDistanceKm(currentStudent.maxDistanceKm ? String(currentStudent.maxDistanceKm) : "");
    setRequiredFacilities(currentStudent.requiredFacilities ?? []);
    setPreferredLanguages(currentStudent.preferredLanguages ?? []);
  }, [currentStudent]);

  function toggleFacility(key: FacilityKey) {
    setRequiredFacilities((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function toggleLanguage(code: SpokenLanguage) {
    setPreferredLanguages((prev) =>
      prev.includes(code) ? prev.filter((l) => l !== code) : [...prev, code]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await updateStudentProfile({
        collegeId: collegeId || undefined,
        preferredArea: preferredArea || undefined,
        gender: gender || undefined,
        budgetMin: budgetMin ? Number(budgetMin) : undefined,
        budgetMax: budgetMax ? Number(budgetMax) : undefined,
        preferredSharing: preferredSharing ? (Number(preferredSharing) as SharingType) : undefined,
        foodPreference,
        acPreference,
        wifiPreference,
        maxDistanceKm: maxDistanceKm ? Number(maxDistanceKm) : null,
        requiredFacilities,
        preferredLanguages,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <StudentShell>
      <div className="max-w-2xl space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t("student.preferencesTitle")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("student.preferencesDesc")}
          </p>
        </header>

        <form onSubmit={handleSave} className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-[var(--shadow-subtle)] space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label={t("student.myCollege")} value={collegeId} onChange={(e) => setCollegeId(e.target.value)}>
              <option value="">{t("filters.anyCollege")}</option>
              {DEMO_COLLEGES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortName} — {c.area}
                </option>
              ))}
            </Select>
            <Select label={t("student.preferredArea")} value={preferredArea} onChange={(e) => setPreferredArea(e.target.value)}>
              <option value="">{t("filters.allAreas")}</option>
              {locations.filter((l) => l.active).map((l) => (
                <option key={l.id} value={l.name}>
                  {l.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              step={500}
              label="Minimum budget (₹/mo)"
              placeholder="e.g. 5000"
              value={budgetMin}
              onChange={(e) => setBudgetMin(e.target.value)}
            />
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              step={500}
              label="Maximum budget (₹/mo)"
              placeholder="e.g. 8000"
              value={budgetMax}
              onChange={(e) => setBudgetMax(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Room preference"
              value={preferredSharing}
              onChange={(e) => setPreferredSharing(e.target.value)}
            >
              <option value="">Any sharing</option>
              <option value="1">Single</option>
              <option value="2">Double Sharing</option>
              <option value="3">Triple Sharing</option>
              <option value="4">4+ Sharing</option>
            </Select>
            <Select
              label="Accommodation preference"
              value={gender}
              onChange={(e) => setGender(e.target.value as GenderPreference | "")}
            >
              <option value="">Any</option>
              <option value="Boys">Boys</option>
              <option value="Girls">Girls</option>
              <option value="Unisex">Mixed</option>
            </Select>
            <Select
              label="Preferred distance"
              value={maxDistanceKm}
              onChange={(e) => setMaxDistanceKm(e.target.value)}
            >
              <option value="">Any distance</option>
              <option value="1">Within 1 km</option>
              <option value="3">Within 3 km</option>
              <option value="5">Within 5 km</option>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Food"
              value={foodPreference}
              onChange={(e) => setFoodPreference(e.target.value as FoodPreference)}
            >
              <option value="required">Required</option>
              <option value="not_required">Not Required</option>
              <option value="flexible">Flexible</option>
            </Select>
            <Select
              label="AC"
              value={acPreference}
              onChange={(e) => setAcPreference(e.target.value as PreferenceStrength)}
            >
              <option value="required">Required</option>
              <option value="preferred">Preferred</option>
              <option value="not_required">Not Required</option>
            </Select>
            <Select
              label="Wi-Fi"
              value={wifiPreference}
              onChange={(e) => setWifiPreference(e.target.value as PreferenceStrength)}
            >
              <option value="required">Required</option>
              <option value="preferred">Preferred</option>
              <option value="not_required">Not Required</option>
            </Select>
          </div>

          <div className="space-y-2.5">
            <p className="text-sm font-medium text-foreground">{t("student.languagesIPrefer")}</p>
            <p className="text-xs text-muted-foreground">
              {t("student.languagesIPreferDesc")}
            </p>
            <div className="flex flex-wrap gap-2">
              {SPOKEN_LANGUAGES.map((lang) => {
                const selected = preferredLanguages.includes(lang.value);
                return (
                  <button
                    key={lang.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleLanguage(lang.value)}
                    className={cn(
                      "min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      selected
                        ? "border-primary bg-primary-subtle text-primary"
                        : "border-border bg-background text-secondary-text hover:border-border-strong"
                    )}
                  >
                    {lang.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-sm font-medium text-foreground">{t("student.mustHaveFacilities")}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {FACILITIES.map((f) => (
                <label
                  key={f.key}
                  className="flex min-h-[40px] items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-surface cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={requiredFacilities.includes(f.key)}
                    onChange={() => toggleFacility(f.key)}
                    className="h-4 w-4 shrink-0 accent-primary"
                  />
                  <span>{f.shortLabel}</span>
                </label>
              ))}
            </div>
          </div>

          <Button type="submit" size="md" loading={saving} disabled={saving}>
            {saving ? t("common.saving") : t("student.savePreferences")}
          </Button>
        </form>
      </div>
    </StudentShell>
  );
}
