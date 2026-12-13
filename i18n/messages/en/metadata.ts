const metadata = {
  // Default metadata
  default: {
    title: "NeuroVox — Radiogenomic 3D MRI Workstation",
    description:
      "Federated 3D Brain Tumor Segmentation with Learned Volumetric MRI Compression and WHO 2021 Molecular Identification",
    keywords: "neurovox, brats, 3d unet, federated learning, mri compression, radiogenomics",
  },

  // Page-specific metadata
  pages: {
    home: {
      title: "Overview",
      description: "Privacy-Aware Radiogenomic AI for 3D Brain Tumor Analysis",
    },
    workspace: {
      title: "3D Workspace",
      description: "Interactive 3D Brain MRI & Tumor Sub-Region Segmentation Viewer",
    },
    compression: {
      title: "Compression Lab",
      description: "Task-Aware Learned Volumetric MRI Compression & Reconstruction Evaluation",
    },
    federated: {
      title: "Federated Learning",
      description: "Multi-Institution Flower Federated Training & Communication Monitor",
    },
    molecular: {
      title: "Molecular & Bridge",
      description: "WHO 2021 CNS Molecular Marker Prediction & Synthetic Bridge Ablations",
    },
    datasets: {
      title: "Datasets & Reports",
      description: "Cohort Registry, Patient-Level Split Audit & Reproducible Export Center",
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
    siteName: "NeuroVox",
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
