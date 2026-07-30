import { cn } from "@/lib/tailwind-utils/utils";

interface NextLogoProps {
  className?: string;
  /**
   * Accessible name. Omit for a decorative mark — the SVG is then hidden from
   * the accessibility tree rather than announced as an unlabelled graphic.
   */
  label?: string;
}

/**
 * The Next.js logomark, inline rather than a file in `public/`.
 *
 * Inlining is what lets the disc paint in `currentColor`: a static `.svg`
 * served through `next/image` bakes its fill in, so it would disappear against
 * one of the two themes. The "N" is *cut out* of the disc by a mask rather than
 * painted in a second colour — a hole shows whatever sits behind it, so the
 * mark needs no knowledge of the surface it lands on.
 *
 * Not a lucide icon, so it does not belong in `lib/icons/icons`.
 */
export function NextLogo({ className, label }: NextLogoProps) {
  return (
    <svg
      viewBox="0 0 180 180"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("text-foreground", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <mask id="next-logo-cutout">
        <circle cx="90" cy="90" r="90" fill="white" />
        {/* Left stem plus the diagonal, as one glyph. */}
        <path
          d="M149.508 157.52 69.142 54H54v71.97h12.114V69.384l73.885 95.461a90.304 90.304 0 0 0 9.509-7.325Z"
          fill="black"
        />
        {/* Right stem. */}
        <rect x="115" y="54" width="12" height="72" fill="black" />
      </mask>

      <circle cx="90" cy="90" r="90" fill="currentColor" mask="url(#next-logo-cutout)" />
    </svg>
  );
}
