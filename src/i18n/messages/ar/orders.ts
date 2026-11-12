import type { orders as en } from "../en/orders";

export const orders: typeof en = {
  title: "الطلبات",
  description: "طلبات تجريبية يستطيع المساعد الذكي البحث فيها. لا تُعرض التفاصيل إلا لرقم واتساب المسجل على الطلب، أو بعد أن يؤكد العميل آخر 4 أرقام منه.",
  search: "ابحث برقم الطلب أو العميل أو الهاتف",
  count: "{n} طلب",
  columns: {
    order: "الطلب",
    customer: "العميل",
    items: "المنتجات",
    total: "الإجمالي",
    status: "الحالة",
    eta: "الموعد المتوقع",
    address: "العنوان",
    placed: "تاريخ الطلب",
  },
  updated: "تم تحديث {order}",
  empty: "لا توجد طلبات مطابقة",
};
