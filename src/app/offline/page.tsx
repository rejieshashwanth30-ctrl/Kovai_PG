import Link from "next/link";
import { WifiOff } from "lucide-react";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { buttonStyles } from "@/components/ui/button";

export default function OfflinePage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-surface px-4 text-center">
      <KovaiPGLogo href="/" size="lg" priority />
      <div className="mt-8 flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground">
        <WifiOff className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-xl font-semibold text-foreground">You&apos;re offline</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        Live PG listings and bed availability require an internet connection. Reconnect and try again.
      </p>
      <Link href="/" className={buttonStyles("primary", "md", "mt-6")}>
        Retry Home
      </Link>
    </div>
  );
}
