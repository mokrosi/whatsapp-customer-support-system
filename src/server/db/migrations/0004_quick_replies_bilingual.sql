ALTER TABLE "quick_replies" ADD COLUMN "body_ar" text;--> statement-breakpoint
DELETE FROM "quick_replies" WHERE "kind" = 'template';
--> statement-breakpoint
UPDATE "quick_replies" SET
  "title" = 'Formal greeting',
  "body" = 'Hello {{customer}}, this is {{agent}} from {{company}} customer support. How may I assist you today?',
  "body_ar" = 'أهلاً {{customer}}، معك {{agent}} من خدمة عملاء {{company}}. كيف أقدر أخدمك اليوم؟'
WHERE "shortcut" = 'hello' AND "body" = 'Hello! Thank you for contacting us. How can I help you today?';
--> statement-breakpoint
UPDATE "quick_replies" SET
  "body_ar" = 'يمكنك إرجاع المنتجات غير المستخدمة خلال 14 يوماً من التوصيل مع الفاتورة الأصلية. يتم رد المبلغ إلى طريقة الدفع الأصلية خلال 5–7 أيام عمل.'
WHERE "shortcut" = 'returns' AND "body_ar" IS NULL AND "body" LIKE 'You can return unused items within 14 days%';
--> statement-breakpoint
UPDATE "quick_replies" SET
  "body_ar" = 'صالة العرض عندنا في الخوير، مسقط (بجانب دوار الخوير). الموقع على خرائط جوجل: https://maps.google.com/?q=Al+Khuwair+Muscat'
WHERE "shortcut" = 'location' AND "body_ar" IS NULL AND "body" LIKE 'Our showroom is in Al Khuwair%';
--> statement-breakpoint
UPDATE "quick_replies" SET
  "title" = 'Closing thanks',
  "body" = 'Thank you for your patience, {{customer}}. Is there anything else I can help you with?',
  "body_ar" = 'مشكور على صبرك يا {{customer}} 🌷 هل في شي ثاني أقدر أساعدك فيه؟'
WHERE "shortcut" = 'thanks' AND "body" = 'Thank you for your patience. Is there anything else I can help you with?';
