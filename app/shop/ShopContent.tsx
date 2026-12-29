"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";

import Breadcrumb from "../../components/ui/Breadcrumb";
import Button from "../../components/ui/Button";
import ProductCard from "../../components/ui/ProductCard";
import FilterSidebar from "../../components/shop/Filtersidebar";

import {
  DEFAULT_FILTERS,
  Product,
  ShopFilters,
  SortOption,
} from "../lib/types";

import { getProducts } from "@/services/product.service";

const PAGE_SIZE = 12; // fills both 3 and 4 column rows

type Sort = SortOption | "name-asc" | "name-desc";

const URL_SORT_MAP: Record<string, Sort> = {
  newest: "newest",
  "price-low": "price-low-high",
  "price-high": "price-high-low",
  featured: "featured",
  "name-asc": "name-asc",
  "name-desc": "name-desc",
};

const SORT_LABELS: [Sort, string][] = [
  ["featured", "Featured"],
  ["newest", "Newest first"],
  ["name-asc", "Name: A to Z"],
  ["name-desc", "Name: Z to A"],
  ["price-low-high", "Price: low to high"],
  ["price-high-low", "Price: high to low"],
];

export default function ShopContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  const [filters, setFilters] = useState<ShopFilters>({
    ...DEFAULT_FILTERS,
    categories: searchParams.get("category") ? [searchParams.get("category")!] : [],
  });

  const [sort, setSort] = useState<Sort>(
    URL_SORT_MAP[searchParams.get("sort") ?? ""] ?? "featured"
  );

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const lastAppliedUrlCategory = useRef(searchParams.get("category"));

  // URL → filters (external navigation only)
  useEffect(() => {
    const categoryFromUrl = searchParams.get("category");
    const sortFromUrl = searchParams.get("sort");

    if (categoryFromUrl === lastAppliedUrlCategory.current) return;
    lastAppliedUrlCategory.current = categoryFromUrl;

    setFilters((prev) => ({
      ...prev,
      categories: categoryFromUrl ? [categoryFromUrl] : [],
    }));

    if (sortFromUrl) {
      setSort(URL_SORT_MAP[sortFromUrl] ?? "featured");
    }
  }, [searchParams]);

  // filters → URL
  useEffect(() => {
    const params = new URLSearchParams();

    filters.categories.forEach((cat) => params.append("category", cat));

    const sortParam = Object.entries(URL_SORT_MAP).find(([, v]) => v === sort)?.[0];
    if (sortParam && sortParam !== "featured") params.set("sort", sortParam);

    const qs = params.toString();
    lastAppliedUrlCategory.current = filters.categories[0] ?? null;

    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, sort]);

  useEffect(() => {
    async function fetchProducts() {
      try {
        setLoading(true);

        const params = new URLSearchParams();
        filters.categories.forEach((cat) => params.append("category", cat));

        switch (sort) {
          case "price-low-high":
            params.append("sort", "price-low");
            break;
          case "price-high-low":
            params.append("sort", "price-high");
            break;
          case "newest":
            params.append("sort", "newest");
            break;
          case "featured":
            params.append("sort", "rating");
            break;
        }

        const data = await getProducts(params);

        const filtered = data.filter((product) => {
          if (product.price > filters.maxPrice) return false;

          if (
            filters.sizes.length &&
            !product.sizes?.some((size) => filters.sizes.includes(size))
          ) {
            return false;
          }

          if (
            filters.colors.length &&
            !product.colors?.some((color) => filters.colors.includes(color))
          ) {
            return false;
          }

          return true;
        });

        // name sorting happens here, so the API needs no change
        if (sort === "name-asc" || sort === "name-desc") {
          const direction = sort === "name-asc" ? 1 : -1;
          filtered.sort((a, b) => direction * a.name.localeCompare(b.name));
        }

        setProducts(filtered);
        setVisibleCount(PAGE_SIZE);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }

    fetchProducts();
  }, [filters, sort]);

  const visibleProducts = products.slice(0, visibleCount);
  const hasMore = visibleCount < products.length;
  const activeCount =
    filters.categories.length + filters.sizes.length + filters.colors.length;

  return (
    <>
      <Breadcrumb items={[{ label: "home", href: "/" }, { label: "shop" }]} />

      <div className="mx-auto max-w-7xl px-6 py-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif text-2xl font-medium text-charcoal">
            All Products
          </h1>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowFilters((open) => !open)}
              aria-expanded={showFilters}
              aria-controls="shop-filters"
              className="h-11 rounded-md border border-charcoal/40 px-4 text-sm text-charcoal hover:border-pink"
            >
              {showFilters ? "Hide filters" : "Show filters"}
              {activeCount > 0 && ` (${activeCount})`}
            </button>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              aria-label="Sort by"
              className="h-11 rounded-md border border-charcoal/40 bg-transparent px-3 text-sm text-charcoal"
            >
              {SORT_LABELS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          className={`grid grid-cols-1 gap-8 ${
            showFilters ? "md:grid-cols-[200px_1fr]" : ""
          }`}
        >
          {/* hidden with CSS so categories and colors aren't fetched again */}
          <div id="shop-filters" className={showFilters ? "" : "hidden"}>
            <FilterSidebar filters={filters} onChange={setFilters} />
          </div>

          <div>
            {loading ? (
              <div className="py-16 text-center">Loading products...</div>
            ) : products.length === 0 ? (
              <p className="py-16 text-center text-sm text-charcoal/55">
                No products found.
              </p>
            ) : (
              <>
                <div
                  className={`grid grid-cols-2 gap-4 md:grid-cols-3 ${
                    showFilters ? "" : "lg:grid-cols-4"
                  }`}
                >
                  {visibleProducts.map((product) => (
                    <ProductCard key={product._id} product={product} />
                  ))}
                </div>

                {hasMore && (
                  <div className="mt-8 text-center">
                    <Button
                      variant="primary"
                      onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                    >
                      Load More
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}