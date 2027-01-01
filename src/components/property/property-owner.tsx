"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Clock,
  MessageCircle,
  Phone,
  CheckCircle2,
  ShieldCheck,
  Send,
} from "lucide-react";
import type { FoodPreference, Owner, PreferenceStrength, Property } from "@/types/domain";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
import { Button, buttonStyles } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatINR } from "@/lib/utils";
import { getStartingRent } from "@/lib/property-utils";
import { getGenderDisplayLabel } from "@/components/property/accommodation-badge";

interface PropertyOwnerCardProps {
  property: Property;
  owner?: Owner;
  enquiryOpen: boolean;
  onOpenEnquiry: () => void;
  onCloseEnquiry: () => void;
}

export function PropertyOwnerCard({
  property,
  owner,
  enquiryOpen,
  onOpenEnquiry,
  onCloseEnquiry,
}: PropertyOwnerCardProps) {
  const { sendEnquiry, trackPropertyEvent, session, currentStudent } = useMarketplace();
  const { t } = useLanguage();
  const startingRent = getStartingRent(property);

  const [selectedRoom, setSelectedRoom] = useState(
    property.rooms[0]?.label ?? "2 Sharing"
  );
  const [budget, setBudget] = useState(
    String(currentStudent.budgetMax || property.rooms[0]?.monthlyRent || startingRent || "")
  );
  const [moveInDate, setMoveInDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [occupants, setOccupants] = useState("1");
  const [foodPreference, setFoodPreference] = useState<FoodPreference>(
    currentStudent.foodPreference ?? "flexible"
  );
  const [acPreference, setAcPreference] = useState<PreferenceStrength>(
    currentStudent.acPreference ?? "not_required"
  );
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [callOpen, setCallOpen] = useState(false);

  const whatsappHref = session.isAuthenticated
    ? `/api/contact/owner/${encodeURIComponent(property.id)}?room=${encodeURIComponent(selectedRoom)}`
    : `/login?next=${encodeURIComponent(`/property/${property.id}`)}`;
  const whatsappAvailable = owner?.hasWhatsapp !== false;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const numericBudget = Number(budget);
    if (!Number.isFinite(numericBudget) || numericBudget < 500) {
      setError("Enter a valid monthly budget (minimum ₹500).");
      return;
    }
    if (!moveInDate) {
      setError("Please select a preferred move-in date.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const result = await sendEnquiry({
        propertyId: property.id,
        roomTypeLabel: selectedRoom,
        budget: Math.round(numericBudget),
        preferredMoveInDate: moveInDate,
        occupants: Number(occupants) >= 1 ? Math.round(Number(occupants)) : 1,
        foodPreference,
        acPreference,
        message: message.trim(),
      });
      if (result.ok) {
        setSubmitted(true);
      } else {
        setError(result.error ?? "Couldn't send your enquiry. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleClose() {
    setSubmitted(false);
    setError("");
    onCloseEnquiry();
  }

  function handleCallOwner() {
    trackPropertyEvent(property.id, "PHONE_CLICK");
    setCallOpen(true);
  }

  const memberYear = owner?.memberSince ? new Date(owner.memberSince).getFullYear() : null;

  return (
    <>
      <div className="rounded-xl border border-border bg-card p-5 space-y-5 shadow-[var(--shadow-subtle)]">
        <div className="flex items-baseline justify-between border-b border-border pb-4">
          <div>
            <p className="text-xs font-medium text-muted-foreground">{t("property.startingRent")}</p>
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatINR(startingRent)}
              <span className="text-sm font-normal text-muted-foreground"> / {t("common.perMonthFull")}</span>
            </p>
          </div>
          <span className="rounded-md bg-muted px-2 py-1 text-[11px] font-semibold text-secondary-text">
            {getGenderDisplayLabel(property.gender)}
          </span>
        </div>

        <div className="space-y-3">
          {owner?.id ? (
            <Link
              href={`/owners/${owner.id}`}
              className="group flex items-center gap-3 rounded-lg -mx-2 px-2 py-1.5 hover:bg-surface transition-colors"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-primary font-semibold text-sm border border-primary-border">
                {owner.name
                  .split(" ")
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join("")}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                    {owner.name}
                  </p>
                  {owner.verified && (
                    <BadgeCheck className="h-4 w-4 shrink-0 text-success" aria-label="Verified owner" />
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {memberYear ? `Member since ${memberYear} · ` : ""}
                  {owner.propertiesCount ?? 1} {(owner.propertiesCount ?? 1) === 1 ? "property" : "properties"} ·{" "}
                  <span className="font-medium text-primary group-hover:underline">{t("property.viewProfile")}</span>
                </p>
              </div>
            </Link>
          ) : (
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-primary font-semibold text-sm border border-primary-border">
                O
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{t("property.propertyOwner")}</p>
                <p className="text-xs text-muted-foreground">Coimbatore</p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2 text-xs text-secondary-text border border-border">
            <Clock className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
            <span>{owner?.responseTimeLabel ?? "Direct owner contact"}</span>
          </div>
        </div>

        <div className="space-y-2.5">
          <Button size="lg" className="w-full" onClick={onOpenEnquiry}>
            <Send className="h-4 w-4" aria-hidden="true" />
            {t("property.imInterested")}
          </Button>

          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
            {whatsappAvailable ? (
              <a
                href={whatsappHref}
                target={session.isAuthenticated ? "_blank" : undefined}
                rel={session.isAuthenticated ? "noopener noreferrer" : undefined}
                className="inline-flex h-11 sm:h-10 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-background px-2.5 text-xs font-semibold text-foreground whitespace-nowrap hover:border-primary hover:text-primary transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {session.isAuthenticated ? t("property.whatsappOwner") : t("property.signInToChat")}
              </a>
            ) : (
              <Button variant="outline" size="md" className="h-11 sm:h-10 text-xs font-semibold px-2.5" disabled>
                {t("property.noWhatsapp")}
              </Button>
            )}
            <Button variant="outline" size="md" className="h-11 sm:h-10 text-xs font-semibold px-2.5" onClick={handleCallOwner}>
              <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t("property.callOwner")}
            </Button>
          </div>
        </div>

        <div className="flex items-start gap-2 text-[11px] text-muted-foreground leading-relaxed">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 mt-0.5 text-success" aria-hidden="true" />
          <span>
            {t("property.maskedPhoneNote", { phone: owner?.maskedPhone ?? "+91 ••••• ••000" })}
          </span>
        </div>
      </div>

      {/* Call Owner Modal */}
      <Modal
        open={callOpen}
        onClose={() => setCallOpen(false)}
        title="Call Property Owner"
        description={`Contact request logged for ${property.name}.`}
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-surface p-4 text-center space-y-1">
            <p className="text-xs text-muted-foreground">{owner?.name ?? "Property Owner"}</p>
            <p className="text-xl font-semibold tracking-wider text-foreground tabular-nums">
              {owner?.maskedPhone ?? "+91 ••••• ••000"}
            </p>
            <p className="text-[11px] text-muted-foreground pt-1">
              Owner phone numbers remain masked publicly to protect against scraping. Use WhatsApp or send an enquiry so the owner can reach out.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setCallOpen(false)}>
              Close
            </Button>
            {whatsappAvailable ? (
              <a
                href={whatsappHref}
                target={session.isAuthenticated ? "_blank" : undefined}
                rel={session.isAuthenticated ? "noopener noreferrer" : undefined}
                className={buttonStyles("primary", "md", "flex-1 gap-1.5")}
              >
                <MessageCircle className="h-4 w-4" />
                {session.isAuthenticated ? "WhatsApp Instead" : "Sign in for WhatsApp"}
              </a>
            ) : (
              <Button className="flex-1" onClick={() => { setCallOpen(false); onOpenEnquiry(); }}>
                Send Enquiry
              </Button>
            )}
          </div>
        </div>
      </Modal>

      {/* Smart "I'm Interested" Modal */}
      <Modal
        open={enquiryOpen}
        onClose={handleClose}
        title={submitted ? t("property.enquirySuccess") : t("property.imInterested")}
        description={
          submitted
            ? undefined
            : `Share your room preference and budget with ${owner?.name ?? "the owner"}.`
        }
      >
        {!session.isAuthenticated ? (
          <div className="space-y-4 py-2 text-center">
            <p className="text-sm text-secondary-text">
              {t("property.signInToEnquire")}
            </p>
            <div className="flex gap-2.5">
              <Button variant="outline" className="flex-1" onClick={handleClose}>
                {t("common.cancel")}
              </Button>
              <Link
                href={`/login?next=${encodeURIComponent(`/property/${property.id}`)}`}
                className={buttonStyles("primary", "md", "flex-1")}
              >
                {t("nav.login")}
              </Link>
            </div>
          </div>
        ) : submitted ? (
          <div className="flex flex-col items-center py-4 text-center space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success-subtle text-success border border-success-border">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-foreground">
                {t("property.enquirySuccess")}
              </h3>
              <p className="max-w-sm text-sm text-muted-foreground">
                The owner can now contact you regarding the{" "}
                <strong className="text-foreground">{selectedRoom}</strong> room at{" "}
                <strong className="text-foreground">{property.name}</strong>.
              </p>
            </div>
            <div className="flex w-full gap-2 pt-2">
              <Button variant="outline" className="flex-1" onClick={handleClose}>
                {t("common.close")}
              </Button>
              <Link href="/student/enquiries" className={buttonStyles("primary", "md", "flex-1")}>
                {t("property.viewMyEnquiries")}
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-lg border border-border bg-surface p-3">
              <p className="text-sm font-semibold text-foreground">{property.name}</p>
              <p className="text-xs text-muted-foreground">
                {property.location.area}, Coimbatore · {property.gender}
              </p>
            </div>

            <Select
              label="Room type *"
              value={selectedRoom}
              onChange={(e) => {
                const label = e.target.value;
                setSelectedRoom(label);
                const match = property.rooms.find((r) => r.label === label);
                if (match && !budget) setBudget(String(match.monthlyRent));
              }}
            >
              {property.rooms.map((room) => (
                <option key={room.id} value={room.label}>
                  {room.label} — {formatINR(room.monthlyRent)}/mo (
                  {room.availableBeds > 0 ? `${room.availableBeds} open` : "Full"})
                </option>
              ))}
            </Select>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                type="number"
                inputMode="numeric"
                min={500}
                max={200000}
                label="Budget (₹ / month) *"
                placeholder="e.g. 7500"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                required
              />
              <Input
                type="date"
                label="Move-in date *"
                value={moveInDate}
                onChange={(e) => setMoveInDate(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                max={10}
                label="Occupants"
                value={occupants}
                onChange={(e) => setOccupants(e.target.value)}
              />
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
                label="AC preference"
                value={acPreference}
                onChange={(e) => setAcPreference(e.target.value as PreferenceStrength)}
              >
                <option value="required">Required</option>
                <option value="preferred">Preferred</option>
                <option value="not_required">Not Required</option>
              </Select>
            </div>

            <Textarea
              label="Message (optional)"
              placeholder="Share your college, course year, or questions about timings..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />

            {error && (
              <p role="alert" className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-xs font-medium text-danger">
                {error}
              </p>
            )}

            <div className="flex gap-2.5 pt-2">
              <Button type="button" variant="outline" className="flex-1" onClick={handleClose}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" className="flex-1" loading={submitting} disabled={submitting}>
                {submitting ? t("common.loading") : t("property.sendEnquiry")}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
