const pages = {
  home: {
    title: "تطبيق Next.js الخاص بك يبدأ من هنا",
    description:
      "توجيه وتدويل بأنواع آمنة، حالة عبر Zustand و React Query، نماذج مُتحقق منها بـ Zod، ومكتبة مكونات بسمات — كل ذلك جاهز.",
    primaryAction: "افتح لوحة التحكم",
    secondaryAction: "تسجيل الدخول",
  },
} as const;

export default pages;
export type PagesMessages = typeof pages;
