import { axe, toHaveNoViolations } from "jest-axe";
import { renderWithProviders } from "../test-utils";
import LoginPage from "@/app/[locale]/(auth)/login/page";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { FileText } from "@/lib/icons/icons";

expect.extend(toHaveNoViolations);

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
}));

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

/**
 * Automated accessibility checks.
 *
 * axe catches the mechanical failures — an input with no label, insufficient
 * contrast, a broken `aria-describedby` reference, a heading level skipped.
 * It cannot judge whether the *experience* is usable, so this complements a
 * manual keyboard pass rather than replacing it.
 */
describe("accessibility", () => {
  it("login page has no violations", async () => {
    const { container } = renderWithProviders(<LoginPage />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("PageHeader has no violations", async () => {
    const { container } = renderWithProviders(
      <PageHeader title="Dashboard" description="An overview" />
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("EmptyState has no violations", async () => {
    const { container } = renderWithProviders(
      <EmptyState icon={FileText} title="No posts yet" description="Create one to get started." />
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
