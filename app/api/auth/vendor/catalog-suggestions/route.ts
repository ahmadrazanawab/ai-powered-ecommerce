import { and, desc, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { db } from "@/app/api/lib/db";
import { categorySchema } from "@/app/api/lib/schema/category-schema";
import { catalogSuggestions } from "@/app/api/lib/schema/catalog-suggestion-schema";
import { vendors } from "@/app/api/lib/schema/vendor";
import {
    deleteCloudinaryImages,
    ProductImageStorageError,
    ProductImageValidationError,
    type UploadedProductImage,
    uploadProductImageFiles,
} from "@/app/api/lib/product-image-storage";
import { verifyVendorToken } from "../verify-token-vendor";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function getActiveVendor(request: NextRequest) {
    const auth = await verifyVendorToken(request);
    if (!auth.success) return { response: auth.response } as const;

    const [vendor] = await db
        .select({ id: vendors.id })
        .from(vendors)
        .where(
            and(
                eq(vendors.id, auth.payload.vendorId),
                eq(vendors.status, "approved"),
                eq(vendors.isActive, true)
            )
        )
        .limit(1);

    if (!vendor) {
        return {
            response: NextResponse.json(
                { success: false, message: "Your vendor account is not approved or active" },
                { status: 403 }
            ),
        } as const;
    }

    return { vendorId: vendor.id } as const;
}

export async function GET(request: NextRequest) {
    try {
        const auth = await getActiveVendor(request);
        if ("response" in auth) return auth.response;

        const data = await db
            .select({
                id: catalogSuggestions.id,
                productName: catalogSuggestions.productName,
                categoryId: catalogSuggestions.categoryId,
                categoryName: categorySchema.name,
                description: catalogSuggestions.description,
                imageUrl: catalogSuggestions.imageUrl,
                status: catalogSuggestions.status,
                reviewedAt: catalogSuggestions.reviewedAt,
                rejectionReason: catalogSuggestions.rejectionReason,
                createdProductId: catalogSuggestions.createdProductId,
                createdAt: catalogSuggestions.createdAt,
            })
            .from(catalogSuggestions)
            .leftJoin(
                categorySchema,
                eq(catalogSuggestions.categoryId, categorySchema.id)
            )
            .where(eq(catalogSuggestions.vendorId, auth.vendorId))
            .orderBy(desc(catalogSuggestions.createdAt));

        return NextResponse.json({ success: true, data });
    } catch (error) {
        console.error("GET_VENDOR_CATALOG_SUGGESTIONS_ERROR:", error);
        return NextResponse.json(
            { success: false, message: "Failed to fetch product suggestions" },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    const uploadedImages: UploadedProductImage[] = [];
    let transactionCompleted = false;

    try {
        const auth = await getActiveVendor(request);
        if ("response" in auth) return auth.response;

        const formData = await request.formData();
        const rawSuggestions = formData.get("suggestions");
        if (typeof rawSuggestions !== "string") {
            return NextResponse.json(
                { success: false, message: "Suggestions are required" },
                { status: 400 }
            );
        }

        let parsedSuggestions: unknown;
        try {
            parsedSuggestions = JSON.parse(rawSuggestions);
        } catch {
            return NextResponse.json(
                { success: false, message: "Suggestions must be valid JSON" },
                { status: 400 }
            );
        }

        if (
            !Array.isArray(parsedSuggestions) ||
            parsedSuggestions.length === 0 ||
            !parsedSuggestions.every(isRecord)
        ) {
            return NextResponse.json(
                { success: false, message: "Submit at least one valid product suggestion" },
                { status: 400 }
            );
        }

        const suggestions = parsedSuggestions;
        const normalized: Array<{
            productName: string;
            categoryId: string | null;
            description: string | null;
            hasImage: boolean;
        }> = [];

        for (const [index, suggestion] of suggestions.entries()) {
            const productName =
                typeof suggestion.productName === "string"
                    ? suggestion.productName.trim()
                    : "";
            const description =
                typeof suggestion.description === "string"
                    ? suggestion.description.trim()
                    : "";
            const categoryId =
                typeof suggestion.categoryId === "string" &&
                suggestion.categoryId.trim()
                    ? suggestion.categoryId.trim()
                    : null;

            if (
                suggestion.categoryId !== undefined &&
                suggestion.categoryId !== null &&
                typeof suggestion.categoryId !== "string"
            ) {
                return NextResponse.json(
                    { success: false, message: `Product ${index + 1} category is invalid` },
                    { status: 400 }
                );
            }
            if (!productName || productName.length > 200) {
                return NextResponse.json(
                    {
                        success: false,
                        message: `Product ${index + 1} needs a name of 1 to 200 characters`,
                    },
                    { status: 400 }
                );
            }
            if (
                suggestion.description !== undefined &&
                suggestion.description !== null &&
                typeof suggestion.description !== "string"
            ) {
                return NextResponse.json(
                    { success: false, message: `Product ${index + 1} description is invalid` },
                    { status: 400 }
                );
            }
            if (description.length > 5000) {
                return NextResponse.json(
                    { success: false, message: `Product ${index + 1} description must be 5000 characters or less` },
                    { status: 400 }
                );
            }
            if (
                categoryId &&
                !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
                    categoryId
                )
            ) {
                return NextResponse.json(
                    { success: false, message: `Product ${index + 1} category is invalid` },
                    { status: 400 }
                );
            }
            if (
                suggestion.hasImage !== undefined &&
                typeof suggestion.hasImage !== "boolean"
            ) {
                return NextResponse.json(
                    { success: false, message: `Product ${index + 1} image selection is invalid` },
                    { status: 400 }
                );
            }

            normalized.push({
                productName,
                categoryId,
                description: description || null,
                hasImage: suggestion.hasImage === true,
            });
        }

        const categoryIds = [
            ...new Set(
                normalized.flatMap((suggestion) =>
                    suggestion.categoryId ? [suggestion.categoryId] : []
                )
            ),
        ];
        if (categoryIds.length > 0) {
            const existingCategories = await db
                .select({ id: categorySchema.id })
                .from(categorySchema)
                .where(inArray(categorySchema.id, categoryIds));
            if (existingCategories.length !== categoryIds.length) {
                return NextResponse.json(
                    { success: false, message: "One or more selected categories are unavailable" },
                    { status: 400 }
                );
            }
        }

        const imageFiles: Array<File | null> = [];
        for (const [index, suggestion] of normalized.entries()) {
            const imageEntry = formData.get(`image-${index}`);
            if (!suggestion.hasImage) {
                if (imageEntry !== null) {
                    return NextResponse.json(
                        { success: false, message: `Product ${index + 1} image is invalid` },
                        { status: 400 }
                    );
                }
                imageFiles.push(null);
                continue;
            }
            if (!(imageEntry instanceof File)) {
                return NextResponse.json(
                    { success: false, message: `Product ${index + 1} image is missing` },
                    { status: 400 }
                );
            }
            imageFiles.push(imageEntry);
        }

        const images: Array<UploadedProductImage | null> = [];
        for (const imageFile of imageFiles) {
            if (!imageFile) {
                images.push(null);
                continue;
            }
            const uploaded = await uploadProductImageFiles(
                [imageFile],
                `aiecommerce/catalog-suggestions/${auth.vendorId}`
            );
            uploadedImages.push(...uploaded);
            images.push(uploaded[0]);
        }

        const created = await db.transaction(async (tx) =>
            tx
                .insert(catalogSuggestions)
                .values(
                    normalized.map((suggestion, index) => ({
                        vendorId: auth.vendorId,
                        productName: suggestion.productName,
                        categoryId: suggestion.categoryId,
                        description: suggestion.description,
                        imageUrl: images[index]?.url ?? null,
                    }))
                )
                .returning()
        );
        transactionCompleted = true;

        return NextResponse.json(
            {
                success: true,
                message: "Product suggestions submitted successfully",
                data: created,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("CREATE_VENDOR_CATALOG_SUGGESTIONS_ERROR:", error);

        if (uploadedImages.length > 0 && !transactionCompleted) {
            await deleteCloudinaryImages(uploadedImages);
        }

        if (error instanceof ProductImageValidationError) {
            return NextResponse.json(
                { success: false, message: error.message },
                { status: 400 }
            );
        }
        if (error instanceof ProductImageStorageError) {
            return NextResponse.json(
                { success: false, message: error.message },
                { status: 502 }
            );
        }

        return NextResponse.json(
            { success: false, message: "Failed to submit product suggestions" },
            { status: 500 }
        );
    }
}
