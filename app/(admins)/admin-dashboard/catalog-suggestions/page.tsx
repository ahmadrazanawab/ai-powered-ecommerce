"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Gem } from "lucide-react";

import { api } from "@/app/lib/axios";
import { cardCls, fieldCls } from "@/app/components/Shop-ui";

type SuggestionStatus = "pending" | "reviewed" | "added_to_catalog" | "rejected";

interface AdminSuggestion {
    id: string;
    vendorName: string;
    productName: string;
    categoryName: string | null;
    description: string | null;
    imageUrl: string | null;
    status: SuggestionStatus;
    reviewedAt: string | null;
    rejectionReason: string | null;
    createdProductId: string | null;
    createdAt: string;
}

interface ProductOption {
    productId: string;
    name: string;
    categoryName: string;
}

interface HttpErrorLike {
    response?: { data?: { message?: string } };
}

function formatDate(value: string) {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date(value));
}

export default function AdminCatalogSuggestionsPage() {
    const queryClient = useQueryClient();
    const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
    const [productSelections, setProductSelections] = useState<Record<string, string>>({});
    const suggestionsQuery = useQuery({
        queryKey: ["admin-catalog-suggestions"],
        queryFn: async () =>
            (await api.get("/api/auth/admin/catalog-suggestions")).data,
    });
    const productsQuery = useQuery({
        queryKey: ["admin-catalog-suggestion-products"],
        queryFn: async () =>
            (
                await api.get("/api/auth/admin/products", {
                    params: { limit: 100 },
                })
            ).data,
        staleTime: 0,
        refetchOnMount: "always",
    });

    const updateMutation = useMutation({
        mutationFn: async ({
            suggestionId,
            action,
            rejectionReason,
            createdProductId,
        }: {
            suggestionId: string;
            action: "review" | "reject" | "add_to_catalog";
            rejectionReason?: string;
            createdProductId?: string;
        }) =>
            (
                await api.patch(
                    `/api/auth/admin/catalog-suggestions/${suggestionId}`,
                    { action, rejectionReason, createdProductId }
                )
            ).data,
        onSuccess: async () => {
            await queryClient.invalidateQueries({
                queryKey: ["admin-catalog-suggestions"],
            });
        },
    });

    const suggestions: AdminSuggestion[] = Array.isArray(
        suggestionsQuery.data?.data
    )
        ? suggestionsQuery.data.data
        : [];
    const products: ProductOption[] = Array.isArray(productsQuery.data?.data)
        ? productsQuery.data.data
        : [];
    const errorMessage =
        (updateMutation.error as HttpErrorLike | null)?.response?.data?.message;

    return (
        <div className="mx-auto max-w-6xl">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <p className="text-xs font-medium uppercase tracking-[0.2em] text-amber-700">
                        Catalog
                    </p>
                    <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                        Product suggestions
                    </h1>
                    <p className="mt-2 text-sm text-slate-600">
                        Review vendor requests, then create accepted products through the
                        existing product workflow.
                    </p>
                </div>
                <Link
                    href="/admin-dashboard/products"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-medium text-amber-200 hover:bg-slate-800"
                >
                    Create product manually
                    <ArrowUpRight className="h-4 w-4" />
                </Link>
            </div>

            {errorMessage && (
                <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {errorMessage}
                </p>
            )}

            {suggestionsQuery.isPending ? (
                <p className="mt-8 text-sm text-slate-500">Loading suggestions…</p>
            ) : suggestionsQuery.isError ? (
                <div className={`${cardCls} mt-8 p-8 text-center`}>
                    <p className="text-sm text-slate-600">
                        We couldn&apos;t load product suggestions.
                    </p>
                    <button
                        type="button"
                        onClick={() => void suggestionsQuery.refetch()}
                        className="mt-4 text-sm font-semibold text-amber-800 underline"
                    >
                        Try again
                    </button>
                </div>
            ) : suggestions.length === 0 ? (
                <div className={`${cardCls} mt-8 p-10 text-center`}>
                    <Gem className="mx-auto h-8 w-8 text-amber-700" />
                    <h2 className="mt-4 text-lg font-semibold text-slate-900">
                        No product suggestions
                    </h2>
                </div>
            ) : (
                <div className="mt-8 space-y-4">
                    {suggestions.map((suggestion) => (
                        <article key={suggestion.id} className={`${cardCls} p-5 sm:p-6`}>
                            <div className="flex flex-col gap-5 sm:flex-row">
                                {suggestion.imageUrl && (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={suggestion.imageUrl}
                                        alt=""
                                        className="h-24 w-24 shrink-0 rounded-xl object-cover"
                                    />
                                )}
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h2 className="text-lg font-semibold text-slate-900">
                                                {suggestion.productName}
                                            </h2>
                                            <p className="mt-1 text-sm text-slate-600">
                                                Vendor:{" "}
                                                <span className="font-medium text-slate-900">
                                                    {suggestion.vendorName}
                                                </span>
                                            </p>
                                            <p className="mt-1 text-sm text-slate-500">
                                                {suggestion.categoryName ?? "No category"} ·{" "}
                                                {formatDate(suggestion.createdAt)}
                                            </p>
                                        </div>
                                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-700">
                                            {suggestion.status.replaceAll("_", " ")}
                                        </span>
                                    </div>
                                    {suggestion.description && (
                                        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                                            {suggestion.description}
                                        </p>
                                    )}
                                    {suggestion.reviewedAt && (
                                        <p className="mt-2 text-xs text-slate-500">
                                            Reviewed {formatDate(suggestion.reviewedAt)}
                                        </p>
                                    )}
                                    {suggestion.rejectionReason && (
                                        <p className="mt-2 text-sm text-rose-700">
                                            Rejection reason: {suggestion.rejectionReason}
                                        </p>
                                    )}

                                    {suggestion.status === "pending" && (
                                        <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
                                            <textarea
                                                rows={2}
                                                maxLength={2000}
                                                value={rejectionReasons[suggestion.id] ?? ""}
                                                onChange={(event) =>
                                                    setRejectionReasons((current) => ({
                                                        ...current,
                                                        [suggestion.id]: event.target.value,
                                                    }))
                                                }
                                                placeholder="Optional rejection reason"
                                                className={`${fieldCls} h-auto px-3 py-2`}
                                            />
                                            <button
                                                type="button"
                                                disabled={updateMutation.isPending}
                                                onClick={() =>
                                                    updateMutation.mutate({
                                                        suggestionId: suggestion.id,
                                                        action: "review",
                                                    })
                                                }
                                                className="inline-flex h-10 items-center justify-center rounded-xl bg-slate-950 px-4 text-sm font-medium text-amber-200 hover:bg-slate-800 disabled:opacity-50"
                                            >
                                                Mark as Reviewed
                                            </button>
                                            <button
                                                type="button"
                                                disabled={updateMutation.isPending}
                                                onClick={() =>
                                                    updateMutation.mutate({
                                                        suggestionId: suggestion.id,
                                                        action: "reject",
                                                        rejectionReason:
                                                            rejectionReasons[suggestion.id] ?? "",
                                                    })
                                                }
                                                className="inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-medium text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50 disabled:opacity-50"
                                            >
                                                Reject
                                            </button>
                                        </div>
                                    )}

                                    {suggestion.status === "reviewed" && (
                                        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                                            {productsQuery.isError ? (
                                                <p className="text-sm text-rose-700">
                                                    Could not load catalog products. Refresh and retry.
                                                </p>
                                            ) : (
                                                <select
                                                    aria-label={`Select created product for ${suggestion.productName}`}
                                                    value={productSelections[suggestion.id] ?? ""}
                                                    onChange={(event) =>
                                                        setProductSelections((current) => ({
                                                            ...current,
                                                            [suggestion.id]: event.target.value,
                                                        }))
                                                    }
                                                    className={`${fieldCls} px-4 sm:max-w-md`}
                                                >
                                                    <option value="">
                                                        Select the product you created manually
                                                    </option>
                                                    {products.map((product) => (
                                                        <option
                                                            key={product.productId}
                                                            value={product.productId}
                                                        >
                                                            {product.name} ({product.categoryName})
                                                        </option>
                                                    ))}
                                                </select>
                                            )}
                                            <button
                                                type="button"
                                                disabled={
                                                    updateMutation.isPending ||
                                                    !productSelections[suggestion.id]
                                                }
                                                onClick={() =>
                                                    updateMutation.mutate({
                                                        suggestionId: suggestion.id,
                                                        action: "add_to_catalog",
                                                        createdProductId:
                                                            productSelections[suggestion.id],
                                                    })
                                                }
                                                className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-700 px-4 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                Mark as Added to Catalog
                                            </button>
                                            <Link
                                                href="/admin-dashboard/products"
                                                className="inline-flex h-11 items-center justify-center rounded-xl px-4 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                                            >
                                                Open Products
                                            </Link>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </div>
    );
}
