const pages = {
  home: {
    title: "تطبيق Next.js الخاص بك يبدأ من هنا",
    description:
      "توجيه وتدويل بأنواع آمنة، حالة عبر Zustand و React Query، نماذج مُتحقق منها بـ Zod، ومكتبة مكونات بسمات — كل ذلك جاهز.",
    primaryAction: "افتح لوحة التحكم",
    secondaryAction: "تسجيل الدخول",
  },

  error: {
    // صفحة 404 - لم يتم العثور على الصفحة
    notFound: {
      title: "الصفحة غير موجودة",
      description: "الصفحة التي تبحث عنها غير موجودة أو تم نقلها.",
      heading: "404",
      primaryButton: "اذهب إلى الرئيسية",
      secondaryButton: "ارجع",
      refreshButton: "تحديث",
      searchTitle: "الصفحات الشائعة",
      autoRedirectMessage: "سيتم إعادة التوجيه إلى الصفحة الرئيسية خلال {count} ثوانٍ...",
      cancelRedirect: "إلغاء",
      supportText: "إذا كنت تعتقد أن هذا خطأ، يرجى",
      contactSupport: "الاتصال بالدعم",
    },

    // صفحة الخطأ العام
    globalError: {
      title: "حدث خطأ ما!",
      description: "حدث خطأ غير متوقع",
      subtitle: "لقد حدث خطأ غير متوقع. تم إعلام فريقنا وسيقوم بالتحقق منه.",
      tryAgainButton: "حاول مرة أخرى",
      goHomeButton: "اذهب إلى الرئيسية",
      errorDetailsTitle: "تفاصيل الخطأ (للتطوير)",
      errorIdLabel: "معرف الخطأ:",
      notifiedMessage: "تم إعلام فريقنا وسيقوم بالتحقق منه.",
    },

    // الإجراءات العامة للخطأ
    actions: {
      retry: "حاول مرة أخرى",
      goHome: "اذهب إلى الرئيسية",
      goBack: "ارجع",
      refresh: "تحديث",
      reload: "إعادة تحميل",
      contactSupport: "الاتصال بالدعم",
      reportIssue: "الإبلاغ عن مشكلة",
    },

    // رسائل حالة الخطأ
    status: {
      loading: "جارٍ التحميل...",
      retrying: "جارٍ إعادة المحاولة...",
      redirecting: "جارٍ إعادة التوجيه...",
      notified: "تم إعلام الفريق",
      investigating: "جارٍ التحقيق",
    },
  },
} as const;

export default pages;
export type PagesMessages = typeof pages;
