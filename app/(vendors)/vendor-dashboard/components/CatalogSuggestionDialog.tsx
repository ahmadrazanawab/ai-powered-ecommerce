"use client";

import { useEffect } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";

import { api } from "@/app/lib/axios";
import { fieldCls, goldBtn } from "@/app/components/Shop-ui";
import type { CategoryI } from "@/app/components/Shop-ui";

interface SuggestionFormEntry {
    productName: string;
    categoryId: string;
    description: string;
    image: File | null;
}

interface FormValues {
    suggestions: SuggestionFormEntry[];
}

interface HttpErrorLike {
    response?: { data?: { message?: string } };
}

interface Props {
    categories: CategoryI[];
    onClose: () => void;
}

export default function CatalogSuggestionDialog({ categories, onClose }: Props) {
    const queryClient = useQueryClient();
    const {
        control,
        register,
        handleSubmit,
        setFocus,
        setValue,
        formState: { errors },
    } = useForm<FormValues>({
        defaultValues: {
            suggestions: [
                { productName: "", categoryId: "", description: "", image: null },
            ],
        },
    });
    const { fields, append, remove } = useFieldArray({
        control,
        name: "suggestions",
    });

    const mutation = useMutation({
        mutationFn: async (values: FormValues) => {
            const formData = new FormData();
            formData.append(
                "suggestions",
                JSON.stringify(
                    values.suggestions.map((suggestion) => ({
                        productName: suggestion.productName.trim(),
                        categoryId: suggestion.categoryId || null,
                        description: suggestion.description.trim(),
                        hasImage: Boolean(suggestion.image),
                    }))
                )
            );
            values.suggestions.forEach((suggestion, index) => {
                if (suggestion.image) {
                    formData.append(`image-${index}`, suggestion.image);
                }
            });

            return (
                await api.post("/api/auth/vendor/catalog-suggestions", formData)
            ).data;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({
                queryKey: ["vendor-catalog-suggestions"],
            });
            toast.success("Your product suggestions were submitted.");
            onClose();
        },
    });

    useEffect(() => {
        setFocus("suggestions.0.productName");
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !mutation.isPending) onClose();
        };
        document.addEventListener("keydown", onKey);
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", onKey);
            document.body.style.overflow = previousOverflow;
        };
    }, [mutation.isPending, onClose, setFocus]);

    const errorMessage =
        (mutation.error as HttpErrorLike | null)?.response?.data?.message ??
        "Could not submit your suggestions. Please try again.";

    return (
        <div
            className="fixed inset-0 z-[70] grid place-items-end bg-slate-950/60 backdrop-blur-sm sm:place-items-center sm:p-4"
            onMouseDown={(event) =>
                event.target === event.currentTarget &&
                !mutation.isPending &&
                onClose()
            }
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="catalog-suggestion-title"
                aria-describedby="catalog-suggestion-description"
                className="max-h-[94vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl ring-1 ring-slate-200/70 sm:max-w-2xl sm:rounded-3xl"
            >
                <form
                    onSubmit={handleSubmit((values) => mutation.mutate(values))}
                    noValidate
                >
                    <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-6">
                        <div>
                            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-amber-700">
                                Catalog request
                            </p>
                            <h2
                                id="catalog-suggestion-title"
                                className="mt-1 text-xl font-semibold text-slate-900"
                            >
                                Suggest a Product
                            </h2>
                            <p
                                id="catalog-suggestion-description"
                                className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600"
                            >
                                Can&apos;t find the product you&apos;re looking for?
                                Suggest it to our admin team for review.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={mutation.isPending}
                            aria-label="Close dialog"
                            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    <div className="space-y-5 p-5 sm:p-6">
                        {fields.map((field, index) => (
                            <fieldset
                                key={field.id}
                                className="space-y-4 rounded-2xl border border-slate-200 p-4 sm:p-5"
                            >
                                <div className="flex items-center justify-between gap-4">
                                    <legend className="px-1 text-sm font-semibold text-slate-900">
                                        Product {index + 1}
                                    </legend>
                                    {fields.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => remove(index)}
                                            disabled={mutation.isPending}
                                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                                        >
                                            <X className="h-3.5 w-3.5" />
                                            Remove
                                        </button>
                                    )}
                                </div>

                                <div>
                                    <label
                                        htmlFor={`suggestion-name-${index}`}
                                        className="text-sm font-medium text-slate-900"
                                    >
                                        Product Name <span className="text-rose-600">*</span>
                                    </label>
                                    <input
                                        id={`suggestion-name-${index}`}
                                        maxLength={200}
                                        aria-invalid={Boolean(
                                            errors.suggestions?.[index]?.productName
                                        )}
                                        className={`${fieldCls} mt-2 px-4`}
                                        placeholder="Enter product name"
                                        {...register(`suggestions.${index}.productName`, {
                                            required: "Product name is required",
                                            validate: (value) =>
                                                Boolean(value.trim()) ||
                                                "Product name is required",
                                            maxLength: {
                                                value: 200,
                                                message: "Use 200 characters or less",
                                            },
                                        })}
                                    />
                                    {errors.suggestions?.[index]?.productName && (
                                        <p role="alert" className="mt-1.5 text-xs text-rose-600">
                                            {errors.suggestions[index]?.productName?.message}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label
                                        htmlFor={`suggestion-category-${index}`}
                                        className="text-sm font-medium text-slate-900"
                                    >
                                        Category{" "}
                                        <span className="font-normal text-slate-500">
                                            (optional)
                                        </span>
                                    </label>
                                    <select
                                        id={`suggestion-category-${index}`}
                                        className={`${fieldCls} mt-2 px-4`}
                                        {...register(`suggestions.${index}.categoryId`)}
                                    >
                                        <option value="">Choose a category</option>
                                        {categories.map((category) => (
                                            <option
                                                key={category.categoryId}
                                                value={category.categoryId}
                                            >
                                                {category.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label
                                        htmlFor={`suggestion-description-${index}`}
                                        className="text-sm font-medium text-slate-900"
                                    >
                                        Product Description{" "}
                                        <span className="font-normal text-slate-500">
                                            (optional)
                                        </span>
                                    </label>
                                    <textarea
                                        id={`suggestion-description-${index}`}
                                        rows={3}
                                        maxLength={5000}
                                        className={`${fieldCls} mt-2 h-auto px-4 py-3`}
                                        placeholder="Share details that may help our team review it"
                                        {...register(`suggestions.${index}.description`, {
                                            maxLength: {
                                                value: 5000,
                                                message: "Use 5000 characters or less",
                                            },
                                        })}
                                    />
                                    {errors.suggestions?.[index]?.description && (
                                        <p role="alert" className="mt-1.5 text-xs text-rose-600">
                                            {errors.suggestions[index]?.description?.message}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label
                                        htmlFor={`suggestion-image-${index}`}
                                        className="text-sm font-medium text-slate-900"
                                    >
                                        Image{" "}
                                        <span className="font-normal text-slate-500">
                                            (optional)
                                        </span>
                                    </label>
                                    <input
                                        id={`suggestion-image-${index}`}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        disabled={mutation.isPending}
                                        className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                                        onChange={(event) =>
                                            setValue(
                                                `suggestions.${index}.image`,
                                                event.target.files?.[0] ?? null,
                                                { shouldDirty: true }
                                            )
                                        }
                                    />
                                </div>
                            </fieldset>
                        ))}

                        <button
                            type="button"
                            onClick={() =>
                                append({
                                    productName: "",
                                    categoryId: "",
                                    description: "",
                                    image: null,
                                })
                            }
                            disabled={mutation.isPending}
                            className="inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-slate-800 ring-1 ring-slate-300 transition hover:bg-slate-50 disabled:opacity-50"
                        >
                            <Plus className="h-4 w-4" />
                            Add Another Product
                        </button>

                        {mutation.isError && (
                            <p
                                role="alert"
                                className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700"
                            >
                                {errorMessage}
                            </p>
                        )}
                    </div>

                    <div className="flex flex-col-reverse gap-3 border-t border-slate-100 p-5 sm:flex-row sm:justify-end sm:p-6">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={mutation.isPending}
                            className="inline-flex h-12 items-center justify-center rounded-xl px-6 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={mutation.isPending}
                            className={`${goldBtn} disabled:cursor-not-allowed disabled:opacity-60`}
                        >
                            {mutation.isPending ? "Submitting…" : "Submit Suggestions"}
                        </button>
                    </div>
                </form>
            </section>
        </div>
    );
}
