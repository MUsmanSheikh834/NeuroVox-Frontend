const dashboard = {
  title: "ڈیش بورڈ",
  description: "اس اسٹارٹر میں ڈیٹا حاصل کرنے کے طریقے کی ایک مثال۔",

  posts: {
    columnTitle: "عنوان",
    columnAuthor: "مصنف",
    columnPublished: "اشاعت",
    loading: "پوسٹس لوڈ ہو رہی ہیں",
    emptyTitle: "ابھی کوئی پوسٹ نہیں",
    emptyDescription: "آپ کی بنائی ہوئی پوسٹس یہاں دکھائی دیں گی۔",
    errorTitle: "پوسٹس لوڈ نہیں ہو سکیں",
    errorDescription: "کچھ غلط ہو گیا۔ تھوڑی دیر بعد دوبارہ کوشش کریں۔",
    pageStatus: "صفحہ {page} از {total}",
    previous: "پچھلا",
    next: "اگلا",
  },
} as const;

export default dashboard;
export type DashboardMessages = typeof dashboard;
