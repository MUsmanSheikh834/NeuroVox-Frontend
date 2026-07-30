import { render } from "@testing-library/react";
import { NextLogo } from "@/components/shared/next-logo";

/**
 * The brand mark on the auth panel.
 *
 * What is worth asserting is the accessibility contract, not the geometry: the
 * mark is decorative in the one place it is used today, and a decorative SVG
 * that announces itself is noise for a screen-reader user. Given a `label` it
 * has to switch to being a real image with a name — there is no third state.
 */
describe("NextLogo", () => {
  it("is hidden from assistive technology when unlabelled", () => {
    const { container } = render(<NextLogo />);
    const svg = container.querySelector("svg");

    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).not.toHaveAttribute("role");
  });

  it("becomes a named image when given a label", () => {
    const { container } = render(<NextLogo label="Next.js" />);
    const svg = container.querySelector("svg");

    expect(svg).toHaveAttribute("role", "img");
    expect(svg).toHaveAttribute("aria-label", "Next.js");
    expect(svg).not.toHaveAttribute("aria-hidden");
  });

  it("merges a caller's classes with its own", () => {
    const { container } = render(<NextLogo className="w-24" />);

    expect(container.querySelector("svg")).toHaveClass("w-24", "text-foreground");
  });
});
