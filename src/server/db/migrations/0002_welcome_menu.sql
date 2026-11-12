ALTER TYPE "public"."escalation_reason" ADD VALUE 'menu_selection';--> statement-breakpoint
ALTER TABLE "departments" ADD COLUMN "name_ar" text;--> statement-breakpoint
UPDATE "departments" SET "name_ar" = CASE "slug"
  WHEN 'orders' THEN 'الطلبات والتوصيل'
  WHEN 'billing' THEN 'الفواتير والحسابات'
  WHEN 'it' THEN 'الدعم الفني وتقنية المعلومات'
  WHEN 'general' THEN 'الاستقبال / عام'
END WHERE "name_ar" IS NULL AND "slug" IN ('orders','billing','it','general');
