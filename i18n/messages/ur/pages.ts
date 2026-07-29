const pages = {
  home: {
    title: "آپ کی Next.js ایپ یہاں سے شروع ہوتی ہے",
    description:
      "ٹائپ شدہ روٹنگ اور i18n، Zustand اور React Query کے ساتھ اسٹیٹ، Zod سے تصدیق شدہ فارمز، اور تھیم والی کمپوننٹ لائبریری — سب پہلے سے تیار۔",
    primaryAction: "ڈیش بورڈ کھولیں",
    secondaryAction: "سائن ان",
  },

  error: {
    // 404 صفحہ نہیں ملا
    notFound: {
      title: "صفحہ نہیں ملا",
      description: "جس صفحے کی آپ تلاش کر رہے ہیں وہ موجود نہیں یا منتقل کر دیا گیا ہے۔",
      heading: "404",
      primaryButton: "ہوم پر جائیں",
      secondaryButton: "واپس جائیں",
      refreshButton: "ریفریش کریں",
      searchTitle: "مشہور صفحات",
      autoRedirectMessage: "{count} سیکنڈز میں ہوم پیج پر ری ڈائریکٹ کیا جا رہا ہے...",
      cancelRedirect: "منسوخ کریں",
      supportText: "اگر آپ کو لگتا ہے کہ یہ ایک غلطی ہے تو براہ کرم",
      contactSupport: "سپورٹ سے رابطہ کریں",
    },

    // عالمی خرابی کا صفحہ
    globalError: {
      title: "کچھ غلط ہو گیا!",
      description: "ایک غیر متوقع خرابی پیش آگئی",
      subtitle:
        "ایک غیر متوقع خرابی ہوئی ہے۔ ہماری ٹیم کو مطلع کر دیا گیا ہے اور وہ اس کی جانچ کرے گی۔",
      tryAgainButton: "دوبارہ کوشش کریں",
      goHomeButton: "ہوم پر جائیں",
      errorDetailsTitle: "خرابی کی تفصیلات (ڈیولپمنٹ)",
      errorIdLabel: "خرابی ID:",
      notifiedMessage: "ہماری ٹیم کو اطلاع دے دی گئی ہے اور وہ جانچ کرے گی۔",
    },

    // عام خرابی کے ایکشنز
    actions: {
      retry: "دوبارہ کوشش کریں",
      goHome: "ہوم پر جائیں",
      goBack: "واپس جائیں",
      refresh: "ریفریش کریں",
      reload: "ری لوڈ کریں",
      contactSupport: "سپورٹ سے رابطہ کریں",
      reportIssue: "مسئلہ رپورٹ کریں",
    },

    // خرابی کی اسٹیٹس میسجز
    status: {
      loading: "لوڈ ہو رہا ہے...",
      retrying: "دوبارہ کوشش کی جا رہی ہے...",
      redirecting: "ری ڈائریکٹ کیا جا رہا ہے...",
      notified: "ٹیم کو اطلاع دے دی گئی ہے",
      investigating: "تحقیقات جاری ہیں",
    },
  },
} as const;

export default pages;
export type PagesMessages = typeof pages;
