import { AlertCircle } from "lucide-react";
import { Button } from "./button";

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "Something went wrong",
  description = "We couldn't load the properties right now. Please try again.",
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-danger-border bg-danger-subtle px-6 py-12 text-center"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-background border border-danger-border text-danger mb-3">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-secondary-text">{description}</p>
      {onRetry && (
        <Button variant="outline" size="md" className="mt-4 bg-background" onClick={onRetry}>
          Try Again
        </Button>
      )}
    </div>
  );
}
