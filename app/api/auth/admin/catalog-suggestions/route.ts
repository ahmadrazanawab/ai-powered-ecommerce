import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/app/api/auth/admin/lib/require-admin";
import { db } from "@/app/api/lib/db";
import { catalogSuggestions } from "@/app/api/lib/schema/catalog-suggestion-schema";
import { categorySchema } from "@/app/api/lib/schema/category-schema";
import { vendors } from "@/app/api/lib/schema/vendor";

export async function GET(request: NextRequest) {
    try {
        const auth = await requireAdmin(request);
        if (!auth.ok) return auth.response;

        const data = await db
            .select({
                id: catalogSuggestions.id,
                vendorId: catalogSuggestions.vendorId,
                vendorName: vendors.name,
                productName: catalogSuggestions.productName,
                categoryId: catalogSuggestions.categoryId,
                categoryName: categorySchema.name,
                description: catalogSuggestions.description,
                imageUrl: catalogSuggestions.imageUrl,
                status: catalogSuggestions.status,
                reviewedBy: catalogSuggestions.reviewedBy,
                reviewedAt: catalogSuggestions.reviewedAt,
                rejectionReason: catalogSuggestions.rejectionReason,
                createdProductId: catalogSuggestions.createdProductId,
                createdAt: catalogSuggestions.createdAt,
            })
            .from(catalogSuggestions)
            .innerJoin(vendors, eq(catalogSuggestions.vendorId, vendors.id))
            .leftJoin(
                categorySchema,
                eq(catalogSuggestions.categoryId, categorySchema.id)
            )
            .orderBy(desc(catalogSuggestions.createdAt));

        return NextResponse.json({ success: true, data });
    } catch (error) {
        console.error("GET_ADMIN_CATALOG_SUGGESTIONS_ERROR:", error);
        return NextResponse.json(
            { success: false, message: "Failed to fetch product suggestions" },
            { status: 500 }
        );
    }
}
