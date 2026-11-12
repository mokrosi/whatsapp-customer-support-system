import type { quickReplies as en } from "../en/quickReplies";

export const quickReplies: typeof en = {
  title: "الردود السريعة والقوالب",
  description: "اكتب / في مربع المحادثة لإدراج رد محفوظ. القوالب تعيد فتح المحادثة بعد انتهاء نافذة الـ 24 ساعة.",
  readOnly: "للقراءة فقط — اطلب من المشرف إضافة الردود أو تعديلها.",
  newReply: "رد سريع جديد",
  newTemplate: "قالب جديد",
  searchPlaceholder: "ابحث في الردود",
  tabs: {
    quick: "الردود السريعة",
    templates: "قوالب الـ 24 ساعة",
  },
  kind: {
    quick_reply: "رد سريع",
    template: "قالب 24 ساعة",
    quickHint: "يُدرج بكتابة / في مربع المحادثة",
    templateHint: "يُرسل كما هو بعد انتهاء نافذة الـ 24 ساعة",
  },
  columns: {
    shortcut: "الاختصار",
    title: "العنوان",
    message: "الرسالة",
    updated: "آخر تحديث",
  },
  empty: "لا يوجد شيء بعد",
  emptyHint: "أنشئ أول رد محفوظ لتسريع الرد على العملاء.",
  dialog: {
    newTitle: "رد محفوظ جديد",
    editTitle: "تعديل الرد المحفوظ",
    shortcut: "الاختصار",
    shortcutHint: "أحرف إنجليزية صغيرة وأرقام وشرطات",
    title: "العنوان",
    titlePlaceholder: "بيانات التحويل البنكي",
    message: "الرسالة",
    preview: "معاينة",
    templateNote: "في بيئة الإنتاج يجب أن تطابق هذه القوالب القوالب المعتمدة من واتساب.",
  },
  deleteTitle: "حذف /{shortcut}؟",
  deleteBody: "سيتم حذفه لجميع الموظفين.",
  deletedToast: "تم حذف /{shortcut}",
  usage: "اكتب /{shortcut}",
};
