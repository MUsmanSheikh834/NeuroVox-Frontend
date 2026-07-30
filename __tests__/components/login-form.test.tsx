import {
  fetchMock,
  installFetchMock,
  jsonResponse,
  renderWithProviders,
  screen,
  userEvent,
  waitFor,
} from "../test-utils";
import { LoginForm } from "@/app/[locale]/(auth)/login/_components/login-form";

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
describe("LoginForm", () => {
  beforeEach(() => {
    push.mockClear();
    installFetchMock();
  });

  it("renders the form with accessible labels", () => {
    renderWithProviders(<LoginForm />);

    expect(screen.getByRole("heading", { level: 1, name: /welcome back/i })).toBeInTheDocument();
    // Fails if `FormLabel`'s htmlFor no longer matches `FormControl`'s id.
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /login/i })).toBeInTheDocument();
  });

  it("shows a translated validation error for a malformed email", async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginForm />);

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
    renderWithProviders(<LoginForm />);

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

  it("starts with empty fields and no demo credentials anywhere", () => {
    // There is no demo mode: the form is empty in every environment, and no
    // credentials are printed on the page. Guards the regression of a starter
    // shipping a password typed into its own login box.
    renderWithProviders(<LoginForm />);

    expect(screen.getByLabelText(/email/i)).toHaveValue("");
    expect(screen.getByLabelText(/password/i)).toHaveValue("");
    expect(screen.queryByText(/password123/)).not.toBeInTheDocument();
  });

  it("submits valid credentials and redirects", async () => {
    const user = userEvent.setup();
    // Stubbed at the network boundary rather than mocking the service module, so
    // the assertion covers the real client: URL building, headers, zod parsing.
    fetchMock.mockResolvedValue(
      jsonResponse({
        token: "token-abc",
        user: { id: "usr_1", name: "Ada", email: "ada@example.com" },
      })
    );

    renderWithProviders(<LoginForm />);

    await user.type(screen.getByLabelText(/email/i), "ada@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: /login/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard"), { timeout: 3000 });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/auth/login");
    expect(init.method).toBe("POST");
  });

  it("shows a translated message when the credentials are rejected", async () => {
    const user = userEvent.setup();
    // A 401 on this endpoint means "wrong password", not "session expired" — the
    // page overrides the generic `auth` copy, and this is what pins that.
    fetchMock.mockResolvedValue(jsonResponse({ message: "Unauthorized" }, 401));

    renderWithProviders(<LoginForm />);

    await user.type(screen.getByLabelText(/email/i), "ada@example.com");
    await user.type(screen.getByLabelText(/password/i), "wrong-password");
    await user.click(screen.getByRole("button", { name: /login/i }));

    const alert = await screen.findByText(/invalid email or password/i, undefined, {
      timeout: 3000,
    });
    expect(alert).toBeInTheDocument();

    // The server's own wording must not reach the user.
    expect(screen.queryByText(/Unauthorized/)).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});
