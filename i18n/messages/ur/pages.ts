const pages = {
  home: {
    title: "آپ کی Next.js ایپ یہاں سے شروع ہوتی ہے",
    description:
      "ٹائپ شدہ روٹنگ اور i18n، Zustand اور React Query کے ساتھ اسٹیٹ، Zod سے تصدیق شدہ فارمز، اور تھیم والی کمپوننٹ لائبریری — سب پہلے سے تیار۔",
    primaryAction: "ڈیش بورڈ کھولیں",
    secondaryAction: "سائن ان",
  },
} as const;

export default pages;
export type PagesMessages = typeof pages;
