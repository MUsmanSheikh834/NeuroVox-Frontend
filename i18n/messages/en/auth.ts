const auth = {
  demo: {
    title: "Demo mode",
    description: "Every form is pre-filled and runs against an in-app mock — no backend needed.",
  },

  // Login page
  login: {
    title: "Welcome back",
    subtitle: "Log in to your account",
    emailLabel: "Email",
    passwordLabel: "Password",
    submitButton: "Login",
    submittingButton: "Signing in...",
    noAccountText: "Don't have an account?",
    signupLink: "Sign up",
    forgotLink: "Forgot your password?",
    success: "Logged in",
    error: "Login failed",
  },

  // Signup page
  signup: {
    title: "Create an account",
    subtitle: "Sign up to get started",
    nameLabel: "Full Name",
    emailLabel: "Email",
    passwordLabel: "Password",
    submitButton: "Sign up",
    submittingButton: "Creating account...",
    hasAccountText: "Already have an account?",
    loginLink: "Log in",
    success: "Account created successfully",
    successDescription: "Your account has been created. Please log in.",
    error: "Signup failed",
  },

  // Forgot password page
  forgot: {
    error: "Request failed",
    title: "Forgot your password?",
    subtitle: "Enter your email address and we'll send you a link to reset your password",
    emailLabel: "Email",
    submitButton: "Send reset link",
    submittingButton: "Sending...",
    backToLogin: "Back to login",
    successMessage: "Reset link sent to your email",
  },

  // OTP page
  otp: {
    title: "Enter verification code",
    subtitle: "We've sent a verification code to your email",
    codeLabel: "Verification code",
    submitButton: "Verify",
    submittingButton: "Verifying...",
    resendButton: "Resend code",
    resendingButton: "Resending...",
    resendText: "Didn't receive the code?",
    backToLogin: "Back to login",
    verifiedMessage: "Verified successfully",
    verifiedDescription: "Your code has been verified successfully.",
    verificationFailed: "Verification failed",
    resendSuccess: "Code resent",
    resendSuccessDescription: "A new verification code has been sent to your email.",
    resendFailed: "Failed to resend code",
  },

  // Reset password page
  reset: {
    error: "Reset failed",
    title: "Reset your password",
    subtitle: "Enter your new password",
    newPasswordLabel: "New password",
    confirmPasswordLabel: "Confirm password",
    submitButton: "Reset password",
    submittingButton: "Resetting...",
    successMessage: "Password reset successfully",
    backToLogin: "Back to login",
  },

  // Common validation messages
  validation: {
    nameRequired: "Name is required",
    nameTooLong: "Name must be 80 characters or fewer",
    emailRequired: "Email is required",
    emailInvalid: "Enter a valid email address",
    passwordRequired: "Password is required",
    passwordTooShort: "Password must be at least {min} characters",
    confirmPasswordRequired: "Confirm your password",
    passwordMismatch: "Passwords do not match",
    otpRequired: "Verification code is required",
    otpInvalid: "Enter the 4-digit code",
  },

  // Common error messages
  errors: {
    loginFailed: "Login failed. Please check your credentials.",
    signupFailed: "Sign up failed. Please try again.",
    resetFailed: "Failed to send reset link. Please try again.",
    verificationFailed: "Verification failed. Please try again.",
    passwordResetFailed: "Password reset failed. Please try again.",
    networkError: "Network error. Please check your connection.",
    serverError: "Server error. Please try again later.",
  },

  // Auth buttons and navigation
  buttons: {
    login: "Login",
    signup: "Sign Up",
    getStarted: "Get Started",
    signIn: "Sign In",
    register: "Register",
    joinNow: "Join Now",
  },

  // Auth labels and tooltips
  labels: {
    loginToAccount: "Login to your account",
    createNewAccount: "Create a new account",
    welcomeBack: "Welcome back",
    joinUs: "Join us today",
  },
} as const;

export default auth;
export type AuthMessages = typeof auth;
