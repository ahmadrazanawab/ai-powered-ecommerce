import { v2 as cloudinary } from "cloudinary";

import { uploadImageToCloudinary } from "./cloudinary";
import {
    getProductImageFileError,
    hasValidProductImageSignature,
} from "@/app/lib/product-image-validation";

export class CategoryImageValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "CategoryImageValidationError";
    }
}

export class CategoryImageStorageError extends Error {
    constructor() {
        super("Could not upload the category image. Please try again.");
        this.name = "CategoryImageStorageError";
    }
}

export async function uploadCategoryImage(
    file: File
): Promise<{ url: string; publicId: string }> {
    const fileError = getProductImageFileError(file);

    if (fileError) {
        throw new CategoryImageValidationError(fileError);
    }

    if (!(await hasValidProductImageSignature(file))) {
        throw new CategoryImageValidationError(
            "The selected file is not a valid JPEG, PNG, or WebP image."
        );
    }

    try {
        return await uploadImageToCloudinary(file, "aiecommerce/categories");
    } catch (error) {
        console.error("CATEGORY_IMAGE_UPLOAD_ERROR:", error);
        throw new CategoryImageStorageError();
    }
}

function getCloudinaryPublicId(imageUrl: string): string | null {
    try {
        const url = new URL(imageUrl);

        if (url.hostname !== "res.cloudinary.com") {
            return null;
        }

        const segments = url.pathname.split("/").filter(Boolean);
        const uploadIndex = segments.findIndex(
            (segment, index) =>
                segment === "upload" && segments[index - 1] === "image"
        );

        if (uploadIndex === -1) {
            return null;
        }

        const assetSegments = segments.slice(uploadIndex + 1);

        if (assetSegments[0] && /^v\d+$/.test(assetSegments[0])) {
            assetSegments.shift();
        }

        const assetPath = assetSegments.join("/");

        if (!assetPath.startsWith("aiecommerce/categories/")) {
            return null;
        }

        return assetPath.replace(/\.[^/.]+$/, "") || null;
    } catch {
        return null;
    }
}

export async function cleanupCategoryImage(publicId: string): Promise<void> {
    try {
        const result = await cloudinary.uploader.destroy(publicId, {
            resource_type: "image",
            invalidate: true,
        });

        if (result.result !== "ok" && result.result !== "not found") {
            throw new Error(`Cloudinary returned ${String(result.result)}`);
        }
    } catch (error) {
        console.error("CATEGORY_IMAGE_CLEANUP_ERROR:", { publicId, error });
    }
}

export async function deleteCategoryImageByUrl(
    imageUrl: string | null
): Promise<void> {
    if (!imageUrl) {
        return;
    }

    const publicId = getCloudinaryPublicId(imageUrl);

    if (publicId) {
        await cleanupCategoryImage(publicId);
    }
}
