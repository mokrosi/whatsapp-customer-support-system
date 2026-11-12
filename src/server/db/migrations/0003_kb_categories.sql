CREATE TABLE "kb_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"name_ar" text,
	"description" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kb_categories_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "kb_articles" ADD COLUMN "category_id" integer;--> statement-breakpoint
ALTER TABLE "kb_articles" ADD CONSTRAINT "kb_articles_category_id_kb_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."kb_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
INSERT INTO "kb_categories" ("name", "sort_order")
SELECT c.category, row_number() OVER (ORDER BY c.category)
FROM (SELECT DISTINCT "category" FROM "kb_articles") c
ON CONFLICT ("name") DO NOTHING;
--> statement-breakpoint
UPDATE "kb_categories" SET "name_ar" = CASE "name"
  WHEN 'Company' THEN 'عن الشركة'
  WHEN 'Delivery' THEN 'التوصيل'
  WHEN 'Payments' THEN 'المدفوعات'
  WHEN 'Returns' THEN 'الإرجاع والاستبدال'
  WHEN 'Warranty' THEN 'الضمان'
  WHEN 'Accounts' THEN 'الحسابات'
  WHEN 'General' THEN 'عام'
END WHERE "name_ar" IS NULL;
--> statement-breakpoint
UPDATE "kb_articles" a SET "category_id" = c."id" FROM "kb_categories" c WHERE c."name" = a."category" AND a."category_id" IS NULL;
