import { axe, toHaveNoViolations } from "jest-axe";
import { renderWithProviders, screen } from "../test-utils";
import { NeuroVoxHeader } from "@/components/layout/neurovox-header";

expect.extend(toHaveNoViolations);

jest.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  usePathname: () => "/workspace",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

describe("NeuroVoxHeader", () => {
  it("renders all 6 workstation navigation tabs and the non-clinical research disclaimer", () => {
    renderWithProviders(<NeuroVoxHeader />);

    expect(screen.getByText("NeuroVox")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Overview/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /3D Workspace/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Compression Lab/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Federated Learning/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Molecular & Bridge/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Datasets & Reports/i })).toBeInTheDocument();
    expect(
      screen.getByText(/Research Prototype Only — Not for Clinical Diagnosis/i)
    ).toBeInTheDocument();
  });

  it("passes automated axe accessibility checks", async () => {
    const { container } = renderWithProviders(<NeuroVoxHeader />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
