const dashboard = {
  title: "لوحة التحكم",
  description: "مثال على نمط جلب البيانات المستخدم في هذا القالب.",

  posts: {
    columnTitle: "العنوان",
    columnAuthor: "الكاتب",
    columnPublished: "تاريخ النشر",
    loading: "جارٍ تحميل المقالات",
    emptyTitle: "لا توجد مقالات بعد",
    emptyDescription: "ستظهر المقالات التي تنشئها هنا.",
    errorTitle: "تعذّر تحميل المقالات",
    errorDescription: "حدث خطأ ما. أعد المحاولة بعد قليل.",
    pageStatus: "الصفحة {page} من {total}",
    previous: "السابق",
    next: "التالي",
  },
} as const;

export default dashboard;
export type DashboardMessages = typeof dashboard;
