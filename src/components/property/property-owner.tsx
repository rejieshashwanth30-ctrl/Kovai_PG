"use client";

import { useState } from "react";
import {
  BadgeCheck,
  Clock,
  MessageCircle,
  Phone,
  CheckCircle2,
  ShieldCheck,
  Send,
} from "lucide-react";
import type { Owner, Property } from "@/types/domain";
import { useMarketplace } from "@/context/marketplace-context";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { buildWhatsAppEnquiryUrl, formatINR } from "@/lib/utils";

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
  const { sendEnquiry, trackPropertyEvent } = useMarketplace();
  const [selectedRoom, setSelectedRoom] = useState(
    property.rooms[0]?.label ?? "2 Sharing"
  );
  const [moveInDate, setMoveInDate] = useState("2027-01-05");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [callOpen, setCallOpen] = useState(false);

  const startingRent = Math.min(...property.rooms.map((r) => r.monthlyRent));
  const whatsappUrl = buildWhatsAppEnquiryUrl({
    whatsappRef: owner?.whatsappRef,
    propertyName: property.name,
    roomLabel: selectedRoom,
    area: property.location.area,
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!moveInDate) {
      setError("Please select a preferred move-in date.");
      return;
    }
    setError("");
    const result = sendEnquiry({
      propertyId: property.id,
      roomTypeLabel: selectedRoom,
      preferredMoveInDate: moveInDate,
      message:
        message.trim() ||
        `Hi, I am interested in the ${selectedRoom} room at ${property.name}. Is it currently available?`,
    });
    if (result) {
      setSubmitted(true);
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

  const memberYear = owner ? new Date(owner.memberSince).getFullYear() : 2024;

  return (
    <>
      <div className="rounded-xl border border-border bg-card p-5 space-y-5 shadow-[var(--shadow-subtle)]">
        {/* Price Header */}
        <div className="flex items-baseline justify-between border-b border-border pb-4">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Starting from</p>
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatINR(startingRent)}
              <span className="text-sm font-normal text-muted-foreground"> / month</span>
            </p>
          </div>
          <span className="rounded-md bg-muted px-2 py-1 text-[11px] font-semibold text-secondary-text">
            {property.gender}
          </span>
        </div>

        {/* Owner summary */}
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-primary font-semibold text-sm border border-primary-border">
              {(owner?.name ?? "O")
                .split(" ")
                .slice(0, 2)
                .map((n) => n[0])
                .join("")}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-semibold text-foreground">
                  {owner?.name ?? "Property Owner"}
                </p>
                {owner?.verified && (
                  <BadgeCheck className="h-4 w-4 shrink-0 text-success" aria-label="Verified owner" />
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Member since {memberYear} · {owner?.propertiesCount ?? 1}{" "}
                {(owner?.propertiesCount ?? 1) === 1 ? "property" : "properties"} ·{" "}
                {owner?.responseRatePercent ?? 90}% response rate
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2 text-xs text-secondary-text border border-border">
            <Clock className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
            <span>{owner?.responseTimeLabel ?? "Usually responds within 2 hours"}</span>
          </div>
        </div>

        {/* Primary CTAs — NO fake "Book Now" */}
        <div className="space-y-2.5">
          <Button size="lg" className="w-full" onClick={onOpenEnquiry}>
            <Send className="h-4 w-4" aria-hidden="true" />
            I&apos;m Interested
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackPropertyEvent(property.id, "WHATSAPP_CLICK")}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-background px-3 text-xs font-semibold text-foreground hover:border-primary hover:text-primary transition-colors"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              WhatsApp Owner
            </a>
            <Button variant="outline" size="md" className="text-xs font-semibold px-3" onClick={handleCallOwner}>
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              Call Owner
            </Button>
          </div>
        </div>

        {/* Privacy note */}
        <div className="flex items-start gap-2 text-[11px] text-muted-foreground leading-relaxed">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 mt-0.5 text-success" aria-hidden="true" />
          <span>
            Phone numbers remain masked publicly ({owner?.maskedPhone ?? "+91 ••••• ••000"}). Enquiries and contact actions help keep listings responsive.
          </span>
        </div>
      </div>

      {/* Call Owner Modal (avoids leaking raw phone numbers in public DOM) */}
      <Modal
        open={callOpen}
        onClose={() => setCallOpen(false)}
        title="Call Property Owner"
        description={`Direct contact request logged for ${property.name}.`}
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-surface p-4 text-center space-y-1">
            <p className="text-xs text-muted-foreground">{owner?.name ?? "Property Owner"}</p>
            <p className="text-xl font-semibold tracking-wider text-foreground tabular-nums">
              {owner?.maskedPhone ?? "+91 ••••• ••000"}
            </p>
            <p className="text-[11px] text-muted-foreground pt-1">
              In production, clicking Call connects via a signed server-side relay so owner numbers stay protected from scraping.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setCallOpen(false)}>
              Close
            </Button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackPropertyEvent(property.id, "WHATSAPP_CLICK")}
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp Instead
            </a>
          </div>
        </div>
      </Modal>

      {/* I'm Interested Modal */}
      <Modal
        open={enquiryOpen}
        onClose={handleClose}
        title={submitted ? "Your enquiry has been sent." : "I'm Interested"}
        description={
          submitted
            ? undefined
            : `Send your room preference directly to ${owner?.name ?? "the owner"}.`
        }
      >
        {submitted ? (
          <div className="flex flex-col items-center py-4 text-center space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success-subtle text-success border border-success-border">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-foreground">
                Your enquiry has been sent.
              </h3>
              <p className="max-w-sm text-sm text-muted-foreground">
                The owner will be able to contact you regarding the{" "}
                <strong className="text-foreground">{selectedRoom}</strong> room at{" "}
                <strong className="text-foreground">{property.name}</strong>.
              </p>
            </div>
            <div className="flex w-full gap-2 pt-2">
              <Button variant="outline" className="flex-1" onClick={handleClose}>
                Done
              </Button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackPropertyEvent(property.id, "WHATSAPP_CLICK")}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp Owner
              </a>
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
              label="Room type"
              value={selectedRoom}
              onChange={(e) => setSelectedRoom(e.target.value)}
            >
              {property.rooms.map((room) => (
                <option key={room.id} value={room.label}>
                  {room.label} — {formatINR(room.monthlyRent)}/mo (
                  {room.availableBeds > 0 ? `${room.availableBeds} left` : "Waitlist"})
                </option>
              ))}
            </Select>

            <Input
              type="date"
              label="Preferred move-in date"
              value={moveInDate}
              onChange={(e) => setMoveInDate(e.target.value)}
              error={error}
              required
            />

            <Textarea
              label="Message (optional)"
              placeholder="Share your college, course year, or questions about food and timings..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />

            <div className="flex gap-2.5 pt-2">
              <Button variant="outline" className="flex-1" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1">
                Send Enquiry
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
