import { renderWithProviders, screen, userEvent, waitFor } from "../test-utils";
import LoginPage from "@/app/[locale]/(auth)/login/page";

const push = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), refresh: jest.fn() }),
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

/**
 * The first component test in the suite, and the one that proves the harness:
 * it renders a real page under the real providers with the real English
 * catalogue.
 *
 * The assertions target *accessible* queries — `getByLabelText`, roles — so the
 * test fails if the label/input association breaks, which is exactly the
 * regression a snapshot test would miss.
 */
describe("LoginPage", () => {
  beforeEach(() => {
    push.mockClear();
  });

  it("renders the form with accessible labels", () => {
    renderWithProviders(<LoginPage />);

    expect(screen.getByRole("heading", { level: 1, name: /welcome back/i })).toBeInTheDocument();
    // Fails if `FormLabel`'s htmlFor no longer matches `FormControl`'s id.
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /login/i })).toBeInTheDocument();
  });

  it("shows a translated validation error for a malformed email", async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), "not-an-email");
    await user.click(screen.getByRole("button", { name: /login/i }));

    // Both fields fail (the password is empty), so query all alerts rather than
    // the singular form, which throws on multiple matches.
    const alerts = await screen.findAllByRole("alert");
    const text = alerts.map((node) => node.textContent).join(" ");

    // The rendered text is the translation, not the schema's raw key — this is
    // the assertion that catches a broken `localizedResolver`.
    expect(text).toContain("Enter a valid email address");
    expect(text).toContain("Password is required");
    expect(text).not.toContain("emailInvalid");
  });

  it("associates the error with the field for screen readers", async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    const email = screen.getByLabelText(/email/i);
    await user.type(email, "nope");
    await user.click(screen.getByRole("button", { name: /login/i }));

    await waitFor(() => expect(email).toHaveAttribute("aria-invalid", "true"));

    // aria-describedby must point at the message element, or the error is
    // rendered but never announced.
    const describedBy = email.getAttribute("aria-describedby") ?? "";
    const messageId = describedBy.split(" ").find((id) => id.endsWith("-message"));
    expect(messageId).toBeDefined();
    expect(document.getElementById(messageId as string)).toHaveTextContent(
      "Enter a valid email address"
    );
  });

  it("does not prefill credentials outside development", () => {
    // NODE_ENV is "test" under Jest, so `demoDefaults` returns empty strings —
    // the same branch production takes.
    renderWithProviders(<LoginPage />);

    expect(screen.getByLabelText(/email/i)).toHaveValue("");
    expect(screen.getByLabelText(/password/i)).toHaveValue("");
    expect(screen.queryByText(/demo@example\.com/)).not.toBeInTheDocument();
  });

  it("submits valid credentials and redirects", async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), "demo@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: /login/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard"), { timeout: 3000 });
  });
});
