"use client";

import { cn } from "@/lib/tailwindUtils/utils";
import { Loader2 } from "@/lib/icons/icons";

interface LoaderProps {
  isLoading: boolean;
  text?: string;
  size?: "sm" | "md" | "lg";
  variant?: "default" | "minimal" | "dots";
}

const SIZE_CLASSES = {
  sm: "h-8 w-8",
  md: "h-12 w-12",
  lg: "h-16 w-16",
} as const;

const TEXT_SIZE_CLASSES = {
  sm: "text-lg sm:text-xl",
  md: "text-xl sm:text-2xl md:text-3xl",
  lg: "text-2xl sm:text-3xl md:text-4xl",
} as const;

const DOT_SIZE_CLASSES = {
  sm: "h-2 w-2",
  md: "h-3 w-3",
  lg: "h-4 w-4",
} as const;

type Size = keyof typeof SIZE_CLASSES;

function Spinner({ variant, size }: { variant: NonNullable<LoaderProps["variant"]>; size: Size }) {
  if (variant === "minimal") {
    return (
      <div
        className={cn(
          "animate-spin rounded-full border-2 border-primary border-t-transparent",
          SIZE_CLASSES[size]
        )}
      />
    );
  }

  if (variant === "dots") {
    return (
      <div className="flex space-x-1">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className={cn("animate-bounce rounded-full bg-primary", DOT_SIZE_CLASSES[size])}
            style={{ animationDelay: `${index * 0.1}s` }}
          />
        ))}
      </div>
    );
  }

  return <Loader2 className={cn("animate-spin text-primary", SIZE_CLASSES[size])} />;
}

/**
 * Full-screen blocking loader.
 *
 * Colours come from the theme tokens, so it follows light/dark automatically —
 * no `useTheme` and no mounted-flag dance.
 */
export default function Loader({
  isLoading,
  text = "Loading...",
  size = "md",
  variant = "default",
}: LoaderProps) {
  if (!isLoading) return null;

  return (
    <div
      className="fixed inset-0 z-1000 flex items-center justify-center bg-background/90 backdrop-blur-sm"
      role="status"
      aria-live="polite"
      aria-label={text}
    >
      <div className="flex flex-col items-center space-y-6 p-8">
        <Spinner variant={variant} size={size} />
        <h2
          className={cn(
            "animate-pulse font-bold tracking-wider text-foreground",
            TEXT_SIZE_CLASSES[size]
          )}
        >
          {text}
        </h2>
      </div>
    </div>
  );
}

export { Loader };
