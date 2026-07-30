const metadata = {
  // Default metadata
  default: {
    title: "Next.js Starter",
    description: "A modern Next.js starter with TypeScript, Tailwind CSS, and more",
    keywords: "nextjs, typescript, tailwindcss, starter, template",
  },

  // Page-specific metadata
  pages: {
    home: {
      title: "Home",
      description: "Welcome to our modern Next.js starter template",
    },
    dashboard: {
      title: "Dashboard",
      description: "Comprehensive dashboard with real-time metrics and analytics",
    },
    auth: {
      login: {
        title: "Login",
        description: "Sign in to your account",
      },
      signup: {
        title: "Sign Up",
        description: "Create a new account",
      },
      forgot: {
        title: "Forgot Password",
        description: "Reset your password",
      },
      otp: {
        title: "Verify Code",
        description: "Enter the verification code we sent you",
      },
      reset: {
        title: "Set a New Password",
        description: "Choose a new password for your account",
      },
    },
  },

  // Open Graph metadata
  openGraph: {
    siteName: "Next.js Starter",
    type: "website",
    locale: "en_US",
  },

  // Twitter metadata
  twitter: {
    card: "summary_large_image",
    site: "@nextjs",
    creator: "@nextjs",
  },
} as const;

export default metadata;
export type MetadataMessages = typeof metadata;
