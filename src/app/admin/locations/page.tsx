"use client";

import { useState } from "react";
import { Plus, MapPin } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";

export default function AdminLocationsPage() {
  const { locations, properties, addLocation, toggleLocationActive } = useMarketplace();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [pincode, setPincode] = useState("");
  const [landmarks, setLandmarks] = useState("");
  const [lat, setLat] = useState("11.0168");
  const [lng, setLng] = useState("76.9850");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFormError("");

    const cleanName = name.trim();
    const cleanPin = pincode.trim();
    const numLat = Number(lat);
    const numLng = Number(lng);

    if (cleanName.length < 2) {
      setFormError("Please enter a valid area name.");
      return;
    }
    if (!/^\d{6}$/.test(cleanPin)) {
      setFormError("Pincode must be a 6-digit number (e.g. 641004).");
      return;
    }
    if (!Number.isFinite(numLat) || numLat < 10.7 || numLat > 11.35 || !Number.isFinite(numLng) || numLng < 76.65 || numLng > 77.3) {
      setFormError("Coordinates must lie within Coimbatore service bounds (lat 10.7–11.35, lng 76.65–77.3).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await addLocation({
        name: cleanName,
        slug: cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
        city: "Coimbatore",
        pincode: cleanPin,
        coordinates: { lat: numLat, lng: numLng },
        active: true,
        landmarks: landmarks.split(",").map((s) => s.trim()).filter(Boolean),
      });
      if (!res.ok) {
        setFormError(res.error ?? "Could not add location.");
        return;
      }
      setName("");
      setPincode("");
      setLandmarks("");
      setFormError("");
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AdminShell>
      <div className="space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Locations</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage supported Coimbatore localities dynamically powering search and filters.
            </p>
          </div>
          <Button
            onClick={() => {
              setFormError("");
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Add Location
          </Button>
        </header>

        {locations.length === 0 ? (
          <EmptyState
            icon={<MapPin className="h-6 w-6" />}
            title="No locations configured"
            description="Add Coimbatore areas to power search suggestions and filters."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-subtle)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface text-xs font-semibold text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Area</th>
                  <th className="px-4 py-3">Pincode</th>
                  <th className="px-4 py-3">Coordinates</th>
                  <th className="px-4 py-3">Listings</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {locations.map((loc) => {
                  const count = properties.filter((p) => p.location.area === loc.name).length;
                  return (
                    <tr key={loc.id} className="hover:bg-surface/40">
                      <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                          {loc.name}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-secondary-text tabular-nums">{loc.pincode}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                        {loc.coordinates.lat.toFixed(4)}, {loc.coordinates.lng.toFixed(4)}
                      </td>
                      <td className="px-4 py-3 tabular-nums">{count}</td>
                      <td className="px-4 py-3">
                        <Badge variant={loc.active ? "success" : "neutral"}>
                          {loc.active ? "Active" : "Hidden"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="outline" size="sm" onClick={() => void toggleLocationActive(loc.id)}>
                          {loc.active ? "Disable" : "Enable"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          if (!submitting) setModalOpen(false);
        }}
        title="Add Coimbatore Locality"
        description="New areas immediately appear in search suggestions and explore filters."
      >
        <form onSubmit={handleAdd} className="space-y-4" noValidate>
          <Input label="Area name" placeholder="e.g. Hope College" value={name} onChange={(e) => setName(e.target.value)} required />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Pincode" placeholder="e.g. 641004" value={pincode} onChange={(e) => setPincode(e.target.value)} maxLength={6} required />
            <Input label="Landmarks (comma separated)" value={landmarks} onChange={(e) => setLandmarks(e.target.value)} placeholder="Avinashi Rd, Mall" />
            <Input label="Latitude" value={lat} onChange={(e) => setLat(e.target.value)} />
            <Input label="Longitude" value={lng} onChange={(e) => setLng(e.target.value)} />
          </div>
          {formError && (
            <p role="alert" className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-xs font-medium text-danger">
              {formError}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="flex-1" disabled={submitting} onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" loading={submitting} disabled={submitting}>
              {submitting ? "Adding..." : "Add Area"}
            </Button>
          </div>
        </form>
      </Modal>
    </AdminShell>
  );
}
