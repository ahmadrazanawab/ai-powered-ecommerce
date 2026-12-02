import {
    index,
    pgEnum,
    pgTable,
    text,
    timestamp,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";

import { adminAccounts } from "./admin-schema";
import { categorySchema } from "./category-schema";
import { productSchema } from "./product-schema";
import { vendors } from "./vendor";

export const catalogSuggestionStatusEnum = pgEnum(
    "catalog_suggestion_status",
    ["pending", "reviewed", "added_to_catalog", "rejected"]
);

export const catalogSuggestions = pgTable(
    "catalog_suggestions",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        vendorId: uuid("vendor_id")
            .notNull()
            .references(() => vendors.id, { onDelete: "cascade" }),
        productName: varchar("product_name", { length: 200 }).notNull(),
        categoryId: uuid("category_id").references(() => categorySchema.id, {
            onDelete: "set null",
        }),
        description: text("description"),
        imageUrl: text("image_url"),
        status: catalogSuggestionStatusEnum("status")
            .notNull()
            .default("pending"),
        reviewedBy: uuid("reviewed_by").references(() => adminAccounts.id, {
            onDelete: "set null",
        }),
        reviewedAt: timestamp("reviewed_at", {
            withTimezone: true,
            mode: "date",
        }),
        rejectionReason: text("rejection_reason"),
        createdProductId: uuid("created_product_id").references(
            () => productSchema.id,
            { onDelete: "set null" }
        ),
        createdAt: timestamp("created_at", {
            withTimezone: true,
            mode: "date",
        })
            .notNull()
            .defaultNow(),
        updatedAt: timestamp("updated_at", {
            withTimezone: true,
            mode: "date",
        })
            .notNull()
            .defaultNow(),
    },
    (table) => [
        index("catalog_suggestions_vendor_id_idx").on(table.vendorId),
        index("catalog_suggestions_status_idx").on(table.status),
    ]
);
