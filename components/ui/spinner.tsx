// ============================================
// T071: Loading Spinner Component
// Reusable spinner for loading states
// WCAG 2.2 AA compliant with sr-only text
// ============================================

import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface SpinnerProps {
  /** Size variant */
  size?: "sm" | "md" | "lg" | "xl";
  /** Additional class names */
  className?: string;
  /** Screen reader text (default: "Loading...") */
  srText?: string;
  /** Show spinner centered in container */
  centered?: boolean;
}

const sizeClasses = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-8 w-8",
  xl: "h-12 w-12",
};

export function Spinner({
  size = "md",
  className,
  srText = "Loading...",
  centered = false,
}: SpinnerProps) {
  const spinner = (
    <div
      role="status"
      aria-live="polite"
      className={cn(centered && "flex items-center justify-center", className)}
    >
      <Loader2
        className={cn("animate-spin text-muted-foreground", sizeClasses[size])}
        aria-hidden="true"
      />
      <span className="sr-only">{srText}</span>
    </div>
  );

  return spinner;
}

/**
 * Full-page spinner overlay for page transitions
 */
export function PageSpinner() {
  return (
    <div className="flex min-h-[400px] items-center justify-center">
      <Spinner size="lg" srText="Loading page..." />
    </div>
  );
}

/**
 * Inline spinner for button states
 */
export function ButtonSpinner({ className }: { className?: string }) {
  return (
    <Loader2
      className={cn("h-4 w-4 animate-spin", className)}
      aria-hidden="true"
    />
  );
}
