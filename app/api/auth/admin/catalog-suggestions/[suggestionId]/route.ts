import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/app/api/auth/admin/lib/require-admin";
import { db } from "@/app/api/lib/db";
import { catalogSuggestions } from "@/app/api/lib/schema/catalog-suggestion-schema";
import { productSchema } from "@/app/api/lib/schema/product-schema";

const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface RouteContext {
    params: Promise<{ suggestionId: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
    try {
        const auth = await requireAdmin(request);
        if (!auth.ok) return auth.response;

        const { suggestionId } = await context.params;
        if (!uuidPattern.test(suggestionId)) {
            return NextResponse.json(
                { success: false, message: "Invalid suggestion ID" },
                { status: 400 }
            );
        }

        const body: unknown = await request.json();
        if (typeof body !== "object" || body === null || Array.isArray(body)) {
            return NextResponse.json(
                { success: false, message: "Request body must be an object" },
                { status: 400 }
            );
        }

        const action = (body as Record<string, unknown>).action;
        const now = new Date();
        let updated;

        if (action === "review") {
            updated = await db
                .update(catalogSuggestions)
                .set({
                    status: "reviewed",
                    reviewedBy: auth.admin.id,
                    reviewedAt: now,
                    rejectionReason: null,
                    updatedAt: now,
                })
                .where(
                    and(
                        eq(catalogSuggestions.id, suggestionId),
                        eq(catalogSuggestions.status, "pending")
                    )
                )
                .returning();
        } else if (action === "reject") {
            const rawReason = (body as Record<string, unknown>).rejectionReason;
            if (
                rawReason !== undefined &&
                rawReason !== null &&
                typeof rawReason !== "string"
            ) {
                return NextResponse.json(
                    { success: false, message: "Rejection reason must be text" },
                    { status: 400 }
                );
            }
            const rejectionReason =
                typeof rawReason === "string" ? rawReason.trim() : "";
            if (rejectionReason.length > 2000) {
                return NextResponse.json(
                    { success: false, message: "Rejection reason must be 2000 characters or less" },
                    { status: 400 }
                );
            }

            updated = await db
                .update(catalogSuggestions)
                .set({
                    status: "rejected",
                    reviewedBy: auth.admin.id,
                    reviewedAt: now,
                    rejectionReason: rejectionReason || null,
                    updatedAt: now,
                })
                .where(
                    and(
                        eq(catalogSuggestions.id, suggestionId),
                        eq(catalogSuggestions.status, "pending")
                    )
                )
                .returning();
        } else if (action === "add_to_catalog") {
            const productId = (body as Record<string, unknown>).createdProductId;
            if (typeof productId !== "string" || !uuidPattern.test(productId)) {
                return NextResponse.json(
                    { success: false, message: "Select a valid product created in the catalog first" },
                    { status: 400 }
                );
            }

            const [product] = await db
                .select({ id: productSchema.id })
                .from(productSchema)
                .where(eq(productSchema.id, productId))
                .limit(1);
            if (!product) {
                return NextResponse.json(
                    { success: false, message: "The selected catalog product does not exist" },
                    { status: 404 }
                );
            }

            updated = await db
                .update(catalogSuggestions)
                .set({
                    status: "added_to_catalog",
                    createdProductId: product.id,
                    updatedAt: now,
                })
                .where(
                    and(
                        eq(catalogSuggestions.id, suggestionId),
                        eq(catalogSuggestions.status, "reviewed")
                    )
                )
                .returning();
        } else {
            return NextResponse.json(
                { success: false, message: "Choose a valid suggestion action" },
                { status: 400 }
            );
        }

        if (updated?.[0]) {
            return NextResponse.json({
                success: true,
                message: "Suggestion updated successfully",
                data: updated[0],
            });
        }

        const [suggestion] = await db
            .select({ id: catalogSuggestions.id })
            .from(catalogSuggestions)
            .where(eq(catalogSuggestions.id, suggestionId))
            .limit(1);

        return NextResponse.json(
            {
                success: false,
                message: suggestion
                    ? "This suggestion has already changed status"
                    : "Product suggestion not found",
            },
            { status: suggestion ? 409 : 404 }
        );
    } catch (error) {
        console.error("UPDATE_ADMIN_CATALOG_SUGGESTION_ERROR:", error);
        return NextResponse.json(
            { success: false, message: "Failed to update product suggestion" },
            { status: 500 }
        );
    }
}
