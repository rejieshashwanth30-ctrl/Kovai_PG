import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { BottomNavigation } from "@/components/dashboard/bottom-navigation";
import { LandingContent } from "@/components/landing/landing-content";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 pb-16 md:pb-0">
        <LandingContent />
      </main>
      <Footer />
      <BottomNavigation variant="marketplace" />
    </div>
  );
}
