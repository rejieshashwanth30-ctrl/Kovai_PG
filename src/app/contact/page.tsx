"use client";

import { useState } from "react";
import { Mail, MapPin, CheckCircle2 } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useMarketplace } from "@/context/marketplace-context";

export default function ContactPage() {
  const { showToast } = useMarketplace();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("Student enquiry support");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSent(true);
    showToast({ title: "Message sent", description: "We'll reply within one business day.", variant: "success" });
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 mx-auto max-w-4xl w-full px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Contact</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
                Talk to Kovai PG
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-secondary-text">
                Questions about verifying a property, updating a listing, or reporting inaccurate availability? Send us a note.
              </p>
            </div>
            <div className="space-y-3 text-sm text-secondary-text">
              <p className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-primary" /> support@kovaipg.in
              </p>
              <p className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-primary" /> Peelamedu, Coimbatore — 641004
              </p>
            </div>
          </div>

          <div className="md:col-span-7">
            {sent ? (
              <div className="rounded-xl border border-success-border bg-success-subtle p-8 text-center space-y-3">
                <CheckCircle2 className="h-8 w-8 text-success mx-auto" />
                <h2 className="text-lg font-semibold text-foreground">Thanks for reaching out</h2>
                <p className="text-sm text-secondary-text">
                  Our Coimbatore support team has logged your message and will respond shortly.
                </p>
                <Button variant="outline" size="sm" onClick={() => setSent(false)}>
                  Send another message
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-6 space-y-4">
                <Input label="Your name" value={name} onChange={(e) => setName(e.target.value)} required />
                <Input type="email" label="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                <Select label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
                  <option>Student enquiry support</option>
                  <option>Owner verification request</option>
                  <option>Report outdated listing</option>
                  <option>General feedback</option>
                </Select>
                <Textarea label="Message" value={message} onChange={(e) => setMessage(e.target.value)} required />
                <Button type="submit" size="lg" className="w-full">
                  Send Message
                </Button>
              </form>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
