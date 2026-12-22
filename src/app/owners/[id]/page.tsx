import type { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { PublicOwnerProfileView } from "@/components/owner/public-owner-profile-view";

export const metadata: Metadata = {
  title: "Owner Profile — Kovai PG",
  description: "View this property owner's public profile and active student accommodation listings in Coimbatore.",
};

export default async function PublicOwnerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Header />
      <main className="flex-1">
        <PublicOwnerProfileView ownerId={id} />
      </main>
      <Footer />
    </div>
  );
}
