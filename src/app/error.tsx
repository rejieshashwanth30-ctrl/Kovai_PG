"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Button, buttonStyles } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App error boundary:", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-danger-border bg-danger-subtle text-danger mb-4">
        <AlertCircle className="h-6 w-6" />
      </div>
      <h1 className="text-xl font-semibold text-foreground">Something went wrong</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        We couldn&apos;t load this view right now. Please try again.
      </p>
      <div className="mt-6 flex gap-2.5">
        <Button onClick={reset}>Try Again</Button>
        <Link href="/" className={buttonStyles("outline", "md")}>
          Go Home
        </Link>
      </div>
    </div>
  );
}
