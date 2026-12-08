"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MapPin, Plus, Search, SlidersHorizontal } from "lucide-react";
import {
  FilterPanel,
  type CatalogFilterValues,
} from "@/components/domain/FilterPanel";
import { ProductGrid } from "@/components/domain/ProductGrid";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button, Eyebrow } from "@/components/ui";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useCategories } from "@/hooks/useCategories";
import { listingsApi } from "@/lib/api/listings";

const MAX_PRICE_CAP = 5_000_000;

type SortMode = "nearby" | "price-low" | "price-high";

interface BrowseInnerProps {
  urlQuery: string;
  urlCategory: string;
  defaultRadius: number;
}

function BrowseInner({
  urlQuery,
  urlCategory,
  defaultRadius,
}: BrowseInnerProps) {
  const router = useRouter();
  const { user } = useAuth();
  const { categories } = useCategories();

  const [keywordInput, setKeywordInput] = useState(urlQuery);
  const [filters, setFilters] = useState<CatalogFilterValues>({
    category: urlCategory,
    type: "",
    condition: "",
    radius: defaultRadius,
    maxPrice: MAX_PRICE_CAP,
    expandRadius: false,
  });
  const [sortMode, setSortMode] = useState<SortMode>("nearby");
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const cacheKey = [
    "listings:browse",
    urlQuery,
    filters.category,
    filters.type,
    filters.condition,
    filters.radius,
    filters.maxPrice,
    filters.expandRadius,
    page,
  ].join("|");

  const { data, isLoading, error } = useAsyncData(cacheKey, () =>
    listingsApi.search({
      q: urlQuery || undefined,
      category: filters.category || undefined,
      type: filters.type || undefined,
      condition: filters.condition || undefined,
      radius: !filters.expandRadius ? filters.radius : undefined,
      maxPrice: filters.maxPrice < MAX_PRICE_CAP ? filters.maxPrice : undefined,
      expandRadius: filters.expandRadius || undefined,
      page,
      limit: 20,
    }),
  );

  const sortedListings = useMemo(() => {
    const raw = data?.listings ?? [];
    if (sortMode === "nearby") return raw;
    return [...raw].sort((a, b) => {
      const priceA = Number(a.price ?? a.pricePerDay ?? 0);
      const priceB = Number(b.price ?? b.pricePerDay ?? 0);
      return sortMode === "price-low" ? priceA - priceB : priceB - priceA;
    });
  }, [data?.listings, sortMode]);

  function pushBrowseUrl(nextQuery: string, nextCategory: string) {
    const params = new URLSearchParams();
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    if (nextCategory) params.set("category", nextCategory);
    const qs = params.toString();
    router.replace(qs ? `/browse?${qs}` : "/browse");
  }

  function handleResetFilters() {
    setKeywordInput("");
    setFilters({
      category: "",
      type: "",
      condition: "",
      radius: defaultRadius,
      maxPrice: MAX_PRICE_CAP,
      expandRadius: false,
    });
    setPage(1);
    router.replace("/browse");
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-6 pb-14 sm:px-5 sm:pt-9 sm:pb-16 lg:px-8">
      {/* Page Title */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-7">
        <div>
          <Eyebrow>Find your next favourite</Eyebrow>
          <h1 className="mt-2 font-serif text-[clamp(28px,4vw,42px)] leading-tight text-ink">
            Explore nearby.
          </h1>
          <p className="mt-1 text-sm text-muted">
            Browse active listings shared by neighbours around your area.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {mobileFiltersOpen ? "Hide filters" : "Filters"}
          </Button>
          <Link href="/post">
            <Button variant="primary">
              <Plus className="h-4 w-4" />
              List an item
            </Button>
          </Link>
        </div>
      </div>

      {/* Inline Keyword Search */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          pushBrowseUrl(keywordInput, filters.category);
        }}
        className="mb-6 flex items-center gap-2 rounded-2xl border border-line bg-paper p-2 shadow-xs"
      >
        <Search className="ml-2 h-4 w-4 shrink-0 text-muted" />
        <input
          type="search"
          value={keywordInput}
          onChange={(e) => setKeywordInput(e.target.value)}
          placeholder="Filter by title or description keywords..."
          aria-label="Filter by keywords"
          className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-sm text-ink placeholder:text-muted focus:outline-none"
        />
        <Button type="submit" size="sm">
          Apply
        </Button>
      </form>

      {/* Main 2-Col Browse Layout */}
      <div className="grid gap-7 lg:grid-cols-[240px_minmax(0,1fr)]">
        <FilterPanel
          categories={categories}
          values={filters}
          maxPriceCap={MAX_PRICE_CAP}
          onChange={(next) => {
            setFilters(next);
            setPage(1);
            if (next.category !== filters.category) {
              pushBrowseUrl(keywordInput, next.category);
            }
          }}
          onReset={handleResetFilters}
          className={mobileFiltersOpen ? "block" : "hidden lg:block"}
        />

        <section>
          {/* Context Banner */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface/60 px-3.5 py-2.5 text-xs text-ink">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              {user?.areaName ? (
                <>
                  Showing approximate distances around{" "}
                  <strong className="text-primary">{user.areaName}</strong>
                  {filters.expandRadius
                    ? " (expanded radius)"
                    : ` (within ${filters.radius} km)`}
                </>
              ) : (
                <>
                  Set your neighbourhood in{" "}
                  <Link
                    href="/dashboard/profile"
                    className="font-bold text-primary underline"
                  >
                    Profile &amp; Location
                  </Link>{" "}
                  for personalised distance filtering.
                </>
              )}
            </span>
          </div>

          {/* Toolbar */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted">
              <strong className="text-ink">
                {data?.pagination?.total ?? sortedListings.length}
              </strong>{" "}
              little treasures to explore
            </p>

            <select
              aria-label="Sort listings"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="rounded-xl border border-line bg-paper px-3 py-2 text-xs font-medium text-ink"
            >
              <option value="nearby">Closest to me</option>
              <option value="price-low">Price: low to high</option>
              <option value="price-high">Price: high to low</option>
            </select>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-status-danger-line bg-status-danger-bg px-4 py-3 text-xs font-medium text-status-danger-ink"
            >
              {error}
            </div>
          )}

          <ProductGrid
            listings={sortedListings}
            isLoading={isLoading}
            onClearFilters={handleResetFilters}
          />

          {/* Pagination */}
          {data?.pagination && data.pagination.totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-xs font-semibold text-muted">
                Page {data.pagination.page} of {data.pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function BrowseView() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const urlQuery = searchParams.get("q") ?? "";
  const urlCategory = searchParams.get("category") ?? "";
  const defaultRadius = user?.searchRadiusKm ?? 5;

  return (
    <BrowseInner
      key={`${urlQuery}|${urlCategory}`}
      urlQuery={urlQuery}
      urlCategory={urlCategory}
      defaultRadius={defaultRadius}
    />
  );
}
