const metadata = {
  // البيانات الوصفية الافتراضية
  default: {
    title: "ستارتر Next.js",
    description: "ستارتر حديث لـ Next.js مع TypeScript وTailwind CSS والمزيد",
    keywords: "nextjs, typescript, tailwindcss, starter, template",
  },

  // بيانات وصفية مخصصة لكل صفحة
  pages: {
    home: {
      title: "الرئيسية",
      description: "مرحبًا بكم في قالب ستارتر Next.js الحديث الخاص بنا",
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
      title: "لوحة التحكم",
      description: "لوحة تحكم شاملة مع مؤشرات وتحليلات في الوقت الفعلي",
    },
    auth: {
      login: {
        title: "تسجيل الدخول",
        description: "قم بتسجيل الدخول إلى حسابك",
      },
      signup: {
        title: "إنشاء حساب",
        description: "أنشئ حسابًا جديدًا",
      },
      forgot: {
        title: "نسيت كلمة المرور",
        description: "أعد تعيين كلمة المرور الخاصة بك",
      },
      otp: {
        title: "تحقق من الرمز",
        description: "أدخل رمز التحقق الذي أرسلناه إليك",
      },
      reset: {
        title: "تعيين كلمة مرور جديدة",
        description: "اختر كلمة مرور جديدة لحسابك",
      },
    },
  },

  // بيانات Open Graph
  openGraph: {
    siteName: "ستارتر Next.js",
    type: "موقع إلكتروني",
    locale: "ar_AR",
  },

  // بيانات تويتر
  twitter: {
    card: "summary_large_image",
    site: "@nextjs",
    creator: "@nextjs",
  },
} as const;

export default metadata;
export type MetadataMessages = typeof metadata;
