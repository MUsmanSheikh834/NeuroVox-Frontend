const metadata = {
  // ڈیفالٹ میٹا ڈیٹا
  default: {
    title: "نیکسٹ.جے ایس اسٹارٹر",
    description: "ایک جدید نیکسٹ.جے ایس اسٹارٹر ٹائپ اسکرپٹ، ٹیل ونڈ CSS اور مزید کے ساتھ",
    keywords: "nextjs, typescript, tailwindcss, starter, template",
  },

  // ہر صفحے کے لیے مخصوص میٹا ڈیٹا
  pages: {
    home: {
      title: "ہوم",
      description: "ہمارے جدید نیکسٹ.جے ایس اسٹارٹر ٹیمپلیٹ میں خوش آمدید",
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
      title: "ڈیش بورڈ",
      description: "ریئل ٹائم میٹرکس اور اینالٹکس کے ساتھ جامع ڈیش بورڈ",
    },
    auth: {
      login: {
        title: "لاگ ان",
        description: "اپنے اکاؤنٹ میں سائن ان کریں",
      },
      signup: {
        title: "سائن اپ",
        description: "نیا اکاؤنٹ بنائیں",
      },
      forgot: {
        title: "پاس ورڈ بھول گئے",
        description: "اپنا پاس ورڈ ری سیٹ کریں",
      },
      otp: {
        title: "کوڈ کی تصدیق",
        description: "ہمارا بھیجا ہوا تصدیقی کوڈ درج کریں",
      },
      reset: {
        title: "نیا پاس ورڈ مقرر کریں",
        description: "اپنے اکاؤنٹ کے لیے نیا پاس ورڈ منتخب کریں",
      },
    },
  },

  // اوپن گراف میٹا ڈیٹا
  openGraph: {
    siteName: "نیکسٹ.جے ایس اسٹارٹر",
    type: "ویب سائٹ",
    locale: "ur_PK",
  },

  // ٹوئٹر میٹا ڈیٹا
  twitter: {
    card: "summary_large_image",
    site: "@nextjs",
    creator: "@nextjs",
  },
} as const;

export default metadata;
export type MetadataMessages = typeof metadata;
