
import { NextResponse, NextRequest } from "next/server";
import { categorySchema } from "../../lib/schema/category-schema";
import { db } from "../../lib/db";
import { categoryValidation } from "../../lib/validations/category-validation";
import { and, eq, ne, or } from "drizzle-orm";
import { verifyAdminToken } from "../../auth/admin/verify-token";
import {
    CategoryImageStorageError,
    CategoryImageValidationError,
    cleanupCategoryImage,
    deleteCategoryImageByUrl,
    uploadCategoryImage,
} from "../../lib/category-image-storage";

export const runtime = "nodejs";

export async function PUT(
    req: NextRequest,
    { params }: { params: Promise<{ categoryId: string }> }
) {
    let uploadedImage: { url: string; publicId: string } | null = null;
    let updateCompleted = false;

    try {
        const auth = await verifyAdminToken(req);
        if (!auth.success) {
            return auth.response;
        }

        // 2. Check permissions
        const allowedRoles = ["admin", "super_admin"];

        if (!allowedRoles.includes(auth.payload.role)) {
            return NextResponse.json(
                {
                    success: false,
                    message: "You do not have permission to create categories",
                },
                { status: 403 }
            );
        }

        const { categoryId } = await params;
        const isMultipart = req.headers
            .get("content-type")
            ?.includes("multipart/form-data") ?? false;
        let body: unknown;
        let imageFile: File | null = null;
        let removeImage = false;

        if (isMultipart) {
            const formData = await req.formData();
            const imageEntry = formData.get("image");
            const removeImageEntry = formData.get("removeImage");

            if (imageEntry !== null) {
                if (!(imageEntry instanceof File)) {
                    return NextResponse.json(
                        {
                            success: false,
                            message: "Category image must be a file",
                        },
                        { status: 400 }
                    );
                }

                imageFile = imageEntry;
            }

            if (
                removeImageEntry !== null &&
                removeImageEntry !== "true" &&
                removeImageEntry !== "false"
            ) {
                return NextResponse.json(
                    { success: false, message: "Image removal value is invalid" },
                    { status: 400 }
                );
            }

            removeImage = removeImageEntry === "true";

            if (imageFile && removeImage) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Choose an image or remove the current image",
                    },
                    { status: 400 }
                );
            }

            const name = formData.get("name");
            const slug = formData.get("slug");
            const description = formData.get("description");

            body = {
                name,
                slug,
                ...(description !== null ? { description } : {}),
            };
        } else {
            body = await req.json();
        }

        const result = categoryValidation.safeParse(body);

        if (!result.success) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid update data",
                    errors: result.error.flatten().fieldErrors,
                },
                { status: 400 }
            );
        }

        const { name, slug, description } = result.data;
        const hasImageUrl =
            typeof body === "object" &&
            body !== null &&
            Object.prototype.hasOwnProperty.call(body, "imageUrl");
        const [existingCategory] = await db
            .select({
                id: categorySchema.id,
                imageUrl: categorySchema.imageUrl,
            })
            .from(categorySchema)
            .where(eq(categorySchema.id, categoryId))
            .limit(1);

        if (!existingCategory) {
            return NextResponse.json(
                { success: false, message: "Category not found" },
                { status: 404 }
            );
        }

        const [duplicate] = await db
            .select({ id: categorySchema.id })
            .from(categorySchema)
            .where(
                and(
                    ne(categorySchema.id, categoryId),
                    or(
                        eq(categorySchema.name, name),
                        eq(categorySchema.slug, slug)
                    )
                )
            )
            .limit(1);

        if (duplicate) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Category name or slug already exists",
                },
                { status: 409 }
            );
        }

        if (imageFile) {
            uploadedImage = await uploadCategoryImage(imageFile);
        }

        const imageUrl = uploadedImage
            ? uploadedImage.url
            : isMultipart
              ? removeImage
                  ? null
                  : existingCategory.imageUrl
              : hasImageUrl
                ? result.data.imageUrl || null
                : existingCategory.imageUrl;

        const [updatedCategory] = await db
            .update(categorySchema)
            .set({ name, slug, description, imageUrl, updatedAt: new Date() })
            .where(eq(categorySchema.id, categoryId))
            .returning();

        if (!updatedCategory) {
            if (uploadedImage) {
                await cleanupCategoryImage(uploadedImage.publicId);
            }

            return NextResponse.json(
                { success: false, message: "Category not found" },
                { status: 404 }
            );
        }
        updateCompleted = true;

        if (existingCategory.imageUrl !== imageUrl) {
            await deleteCategoryImageByUrl(existingCategory.imageUrl);
        }

        return NextResponse.json(
            {
                success: true,
                message: "Update category successful",
                data: updatedCategory,
            },
            { status: 200 }
        );
    } catch (error) {
        console.error("UPDATE_CATEGORY_ERROR:", error);

        if (uploadedImage && !updateCompleted) {
            await cleanupCategoryImage(uploadedImage.publicId);
        }

        if (error instanceof CategoryImageValidationError) {
            return NextResponse.json(
                { success: false, message: error.message },
                { status: 400 }
            );
        }

        if (error instanceof CategoryImageStorageError) {
            return NextResponse.json(
                { success: false, message: error.message },
                { status: 502 }
            );
        }

        return NextResponse.json(
            {
                success: false,
                message: "Internal server error",
            },
            { status: 500 }
        );
    }
}

// delete category
export async function DELETE(req: NextRequest,
    { params }: { params: Promise<{ categoryId: string }> }) {
    try {

        const auth = await verifyAdminToken(req);
        if (!auth.success) {
            return auth.response;
        }

        // 2. Check permissions
        const allowedRoles = ["admin", "super_admin"];

        if (!allowedRoles.includes(auth.payload.role)) {
            return NextResponse.json(
                {
                    success: false,
                    message: "You do not have permission to create categories",
                },
                { status: 403 }
            );
        }
        const { categoryId } = await params;
        const [deletedCategory] = await db
            .delete(categorySchema)
            .where(eq(categorySchema.id, categoryId))
            .returning();

        if (!deletedCategory) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Category not found",
                },
                { status: 404 }
            );
        }

        await deleteCategoryImageByUrl(deletedCategory.imageUrl);

        return NextResponse.json(
            {
                success: true,
                message: "Delete category successful",
                data: deletedCategory,
            },
            { status: 200 }
        );
    } catch (error) {
        console.error("DELETE_CATEGORY_ERROR:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Internal server error",
            },
            { status: 500 }
        );
    }
}
