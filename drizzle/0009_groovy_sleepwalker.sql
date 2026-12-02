CREATE TYPE "public"."catalog_suggestion_status" AS ENUM('pending', 'reviewed', 'added_to_catalog', 'rejected');--> statement-breakpoint
CREATE TABLE "catalog_suggestions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vendor_id" uuid NOT NULL,
	"product_name" varchar(200) NOT NULL,
	"category_id" uuid,
	"description" text,
	"image_url" text,
	"status" "catalog_suggestion_status" DEFAULT 'pending' NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"rejection_reason" text,
	"created_product_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "catalog_suggestions" ADD CONSTRAINT "catalog_suggestions_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_suggestions" ADD CONSTRAINT "catalog_suggestions_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_suggestions" ADD CONSTRAINT "catalog_suggestions_reviewed_by_admins_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_suggestions" ADD CONSTRAINT "catalog_suggestions_created_product_id_products_id_fk" FOREIGN KEY ("created_product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "catalog_suggestions_vendor_id_idx" ON "catalog_suggestions" USING btree ("vendor_id");--> statement-breakpoint
CREATE INDEX "catalog_suggestions_status_idx" ON "catalog_suggestions" USING btree ("status");