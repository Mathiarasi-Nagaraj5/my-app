"use client";

import { ReactNode, useEffect, useState } from "react";
import { ShopFilters } from "../../app/lib/types";

interface Category {
  name: string;
  slug: string;
}

const ALL_SIZES = ["S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"];

interface FilterSidebarProps {
  filters: ShopFilters;
  onChange: (next: ShopFilters) => void;
}

// one collapsible row: click the title to open or close it
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-b border-charcoal/15">
      <summary className="flex cursor-pointer list-none items-center justify-between py-6 text-sm font-medium tracking-wide text-charcoal [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden="true" className="transition-transform group-open:rotate-180">
          ⌄
        </span>
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  );
}

export default function FilterSidebar({ filters, onChange }: FilterSidebarProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [availableColors, setAvailableColors] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/categories")
      .then((res) => res.json())
      .then((data) => setCategories(data))
      .catch((err) => console.error("Failed to fetch categories:", err));

    fetch("/api/products/colors")
      .then((res) => res.json())
      .then((data) => setAvailableColors(data))
      .catch((err) => console.error("Failed to fetch product colors:", err));
  }, []);

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  return (
    <div className="w-full text-sm">
      <Section title="Category">
        <div className="flex flex-col gap-3">
          {categories.map((cat) => (
            <label key={cat.slug} className="flex items-center gap-3 text-lg text-charcoal/75">
              <input
                type="checkbox"
                checked={filters.categories.includes(cat.slug)}
                onChange={() =>
                  onChange({ ...filters, categories: toggle(filters.categories, cat.slug) })
                }
                className="accent-pink"
              />
              {cat.name}
            </label>
          ))}
        </div>
      </Section>

      <Section title="Price">
        <input
          type="range"
          min={100}
          max={3000}
          step={100}
          value={filters.maxPrice}
          onChange={(e) => onChange({ ...filters, maxPrice: Number(e.target.value) })}
          aria-label="Maximum price"
          className="w-full accent-pink"
        />
        <div className="flex justify-between text-charcoal/55">
          <span>₹100</span>
          <span>up to ₹{filters.maxPrice.toLocaleString("en-IN")}</span>
        </div>
      </Section>

      <Section title="Size">
        <div className="flex flex-wrap gap-2">
          {ALL_SIZES.map((size) => {
            const active = filters.sizes.includes(size);
            return (
              <button
                key={size}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ ...filters, sizes: toggle(filters.sizes, size) })}
                className={`h-11 w-11 rounded border text-xs ${
                  active ? "border-pink font-medium text-pink" : "border-charcoal/40 text-charcoal/70"
                }`}
              >
                {size}
              </button>
            );
          })}
        </div>
      </Section>

      {availableColors.length > 0 && (
        <Section title="Color">
          <div className="flex flex-wrap gap-3">
            {availableColors.map((color) => {
              const active = filters.colors.includes(color);
              return (
                <button
                  key={color}
                  type="button"
                  aria-label={`Filter by color ${color}`}
                  aria-pressed={active}
                  onClick={() => onChange({ ...filters, colors: toggle(filters.colors, color) })}
                  style={{ backgroundColor: color }}
                  className={`h-8 w-8 rounded-full border-2 ${
                    active ? "border-pink" : "border-charcoal/20"
                  }`}
                />
              );
            })}
          </div>
        </Section>
      )}
    </div>
  );
}