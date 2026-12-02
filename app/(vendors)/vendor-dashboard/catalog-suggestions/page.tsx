"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Gem } from "lucide-react";

import { api } from "@/app/lib/axios";
import { cardCls } from "@/app/components/Shop-ui";

type SuggestionStatus = "pending" | "reviewed" | "added_to_catalog" | "rejected";

interface VendorSuggestion {
    id: string;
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

const statusDetails: Record<SuggestionStatus, { label: string; className: string; message: string }> = {
    pending: {
        label: "PENDING",
        className: "bg-amber-50 text-amber-800 ring-amber-200",
        message: "Waiting for admin review.",
    },
    reviewed: {
        label: "REVIEWED",
        className: "bg-blue-50 text-blue-800 ring-blue-200",
        message: "Your suggestion has been reviewed by our admin team.",
    },
    added_to_catalog: {
        label: "ADDED_TO_CATALOG",
        className: "bg-emerald-50 text-emerald-800 ring-emerald-200",
        message: "Product has been added to the catalog.",
    },
    rejected: {
        label: "REJECTED",
        className: "bg-rose-50 text-rose-800 ring-rose-200",
        message: "Suggestion was not approved.",
    },
};

function formatDate(value: string) {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date(value));
}

export default function CatalogSuggestionsPage() {
    const { data, isPending, isError, refetch } = useQuery({
        queryKey: ["vendor-catalog-suggestions"],
        queryFn: async () =>
            (await api.get("/api/auth/vendor/catalog-suggestions")).data,
        refetchOnMount: "always",
    });
    const suggestions: VendorSuggestion[] = Array.isArray(data?.data)
        ? data.data
        : [];

    return (
        <div>
            <Link
                href="/vendor-dashboard/catalog"
                className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-950"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to catalog
            </Link>

            <div className="mt-5">
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-amber-700">
                    Catalog
                </p>
                <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                    Product suggestions
                </h1>
                <p className="mt-2 text-sm text-slate-600">
                    Follow the review status of products you have suggested.
                </p>
            </div>

            {isPending ? (
                <p className="mt-8 text-sm text-slate-500">Loading suggestions…</p>
            ) : isError ? (
                <div className={`${cardCls} mt-8 p-8 text-center`}>
                    <p className="text-sm text-slate-600">
                        We couldn&apos;t load your suggestions.
                    </p>
                    <button
                        type="button"
                        onClick={() => void refetch()}
                        className="mt-4 text-sm font-semibold text-amber-800 underline"
                    >
                        Try again
                    </button>
                </div>
            ) : suggestions.length === 0 ? (
                <div className={`${cardCls} mt-8 p-10 text-center`}>
                    <Gem className="mx-auto h-8 w-8 text-amber-700" />
                    <h2 className="mt-4 text-lg font-semibold text-slate-900">
                        No suggestions yet
                    </h2>
                    <p className="mt-2 text-sm text-slate-600">
                        Suggest a product from the catalog page to get started.
                    </p>
                    <Link
                        href="/vendor-dashboard/catalog"
                        className="mt-5 inline-flex text-sm font-semibold text-amber-800 underline"
                    >
                        Browse the catalog
                    </Link>
                </div>
            ) : (
                <div className="mt-8 space-y-4">
                    {suggestions.map((suggestion) => {
                        const status = statusDetails[suggestion.status];
                        return (
                            <article
                                key={suggestion.id}
                                className={`${cardCls} flex flex-col gap-5 p-5 sm:flex-row sm:p-6`}
                            >
                                {suggestion.imageUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={suggestion.imageUrl}
                                        alt=""
                                        className="h-24 w-24 shrink-0 rounded-xl object-cover"
                                    />
                                ) : (
                                    <span className="grid h-24 w-24 shrink-0 place-items-center rounded-xl bg-slate-950 text-amber-300">
                                        <Gem className="h-8 w-8" />
                                    </span>
                                )}
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h2 className="text-lg font-semibold text-slate-900">
                                                {suggestion.productName}
                                            </h2>
                                            <p className="mt-1 text-sm text-slate-500">
                                                {suggestion.categoryName ?? "No category"}
                                            </p>
                                        </div>
                                        <span
                                            className={`rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide ring-1 ${status.className}`}
                                        >
                                            {status.label}
                                        </span>
                                    </div>
                                    {suggestion.description && (
                                        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                                            {suggestion.description}
                                        </p>
                                    )}
                                    <p className="mt-3 text-xs text-slate-500">
                                        Submitted {formatDate(suggestion.createdAt)}
                                    </p>
                                    {suggestion.reviewedAt && (
                                        <p className="mt-1 text-xs text-slate-500">
                                            Reviewed {formatDate(suggestion.reviewedAt)}
                                        </p>
                                    )}
                                    <p className="mt-3 text-sm font-medium text-slate-700">
                                        {status.message}
                                    </p>
                                    {suggestion.rejectionReason && (
                                        <p className="mt-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
                                            Reason: {suggestion.rejectionReason}
                                        </p>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
