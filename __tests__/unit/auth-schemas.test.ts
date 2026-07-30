import {
  loginSchema,
  signupSchema,
  forgotSchema,
  otpSchema,
  resetSchema,
  PASSWORD_MIN_LENGTH,
  NAME_MAX_LENGTH,
  OTP_LENGTH,
} from "@/lib/schemas/auth";
import messages from "@/i18n/messages/en/index";

/**
 * Schema tests are the cheapest high-value tests in the app: the rules here are
 * enforced on every form *and* in the mock backend, so a regression is wide.
 */
describe("auth schemas", () => {
  describe("loginSchema", () => {
    it("accepts a well-formed credential pair", () => {
      const result = loginSchema.safeParse({ email: "a@b.com", password: "whatever" });
      expect(result.success).toBe(true);
    });

    it("trims the email before validating", () => {
      const result = loginSchema.safeParse({ email: "  a@b.com  ", password: "x" });
      expect(result.success && result.data.email).toBe("a@b.com");
    });

    it("rejects a malformed email", () => {
      const result = loginSchema.safeParse({ email: "not-an-email", password: "x" });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe("emailInvalid");
    });

    // Login must not apply the length rule: an existing account may predate the
    // current policy, and rejecting a real password at sign-in is a lockout.
    it("does not enforce the minimum length", () => {
      const result = loginSchema.safeParse({ email: "a@b.com", password: "old" });
      expect(result.success).toBe(true);
    });
  });

  describe("signupSchema", () => {
    it("enforces the minimum password length", () => {
      const short = "a".repeat(PASSWORD_MIN_LENGTH - 1);
      const result = signupSchema.safeParse({ name: "A", email: "a@b.com", password: short });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe("passwordTooShort");
    });

    it("accepts a password at exactly the minimum length", () => {
      const exact = "a".repeat(PASSWORD_MIN_LENGTH);
      const result = signupSchema.safeParse({ name: "A", email: "a@b.com", password: exact });
      expect(result.success).toBe(true);
    });

    it("rejects a name past the maximum", () => {
      const result = signupSchema.safeParse({
        name: "a".repeat(NAME_MAX_LENGTH + 1),
        email: "a@b.com",
        password: "password123",
      });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe("nameTooLong");
    });

    it("rejects a whitespace-only name", () => {
      const result = signupSchema.safeParse({
        name: "   ",
        email: "a@b.com",
        password: "password123",
      });
      expect(result.success).toBe(false);
    });
  });

  describe("otpSchema", () => {
    // Derived from the constant rather than hardcoded, so changing OTP_LENGTH
    // moves the test with the schema instead of breaking it.
    const valid = "1".repeat(OTP_LENGTH);

    it(`accepts exactly ${OTP_LENGTH} digits`, () => {
      expect(otpSchema.safeParse({ code: valid }).success).toBe(true);
    });

    it.each([
      valid.slice(1), // one short
      `${valid}1`, // one long
      `${valid.slice(1)}a`, // right length, not all digits
      "",
    ])("rejects %p", (code) => {
      expect(otpSchema.safeParse({ code }).success).toBe(false);
    });
  });

  describe("resetSchema", () => {
    it("accepts a matching pair", () => {
      const result = resetSchema.safeParse({
        password: "password123",
        confirmPassword: "password123",
      });
      expect(result.success).toBe(true);
    });

    it("reports a mismatch against confirmPassword, not the root", () => {
      const result = resetSchema.safeParse({
        password: "password123",
        confirmPassword: "password124",
      });

      expect(result.success).toBe(false);
      const issue = result.error?.issues.find((i) => i.message === "passwordMismatch");
      // Path matters: it decides which field renders the error.
      expect(issue?.path).toEqual(["confirmPassword"]);
    });
  });

  describe("forgotSchema", () => {
    it("requires an email", () => {
      expect(forgotSchema.safeParse({ email: "" }).success).toBe(false);
    });
  });

  /**
   * Schema messages are translation keys. A key with no matching entry renders
   * as the raw key ("emailInvalid") to the user, so this walks every schema and
   * checks each message resolves.
   */
  it("every schema message has an auth.validation translation", () => {
    const schemas = [loginSchema, signupSchema, forgotSchema, otpSchema, resetSchema];
    const known = Object.keys(messages.auth.validation);

    const emitted = new Set<string>();
    const inputs = [
      { email: "bad", password: "", name: "", code: "", confirmPassword: "" },
      { email: "", password: "x", name: "a".repeat(200), code: "abc", confirmPassword: "y" },
    ];

    for (const schema of schemas) {
      for (const input of inputs) {
        const result = schema.safeParse(input);
        result.error?.issues.forEach((issue) => emitted.add(issue.message));
      }
    }

    expect(emitted.size).toBeGreaterThan(0);
    expect([...emitted].filter((key) => !known.includes(key))).toEqual([]);
  });
});
