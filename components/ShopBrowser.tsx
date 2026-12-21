"use client";

// Budget + sort for the shop, category and gift pages. Choices live in the address
// (?max=30&sort=price-asc) so they can be shared and "New in" links work.
// The page first shows the full list (for Google and fast loading); the address is read
// once the page has loaded, so nothing on screen gets swapped out.
import { useEffect, useState } from "react";
import { ProductGrid } from "./ProductCard";
import { SORTS, sortProducts, type Product, type SortId } from "@/lib/products";

const parseMax = (v: string | null) => {
  const n = Number(v);
  return v && Number.isFinite(n) && n > 0 ? n : null;
};

export function ShopBrowser({ products, basePath }: { products: Product[]; basePath: string }) {
  const [sort, setSort] = useState<SortId>("featured");
  const [max, setMax] = useState<number | null>(null);
  // what the customer is typing (the list filters as they type)
  const [budget, setBudget] = useState("");

  // read ?sort= and ?max= from the address after loading
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const s = SORTS.find((x) => x.id === q.get("sort"))?.id;
    if (s) setSort(s);
    const m = parseMax(q.get("max"));
    if (m) {
      setMax(m);
      setBudget(String(m));
    }
  }, []);

  const go = (next: { sort?: SortId; max?: number | null }) => {
    const s = next.sort ?? sort;
    const m = next.max === undefined ? max : next.max;
    setSort(s);
    setMax(m);
    const q = new URLSearchParams();
    if (s !== "featured") q.set("sort", s);
    if (m) q.set("max", String(m));
    const qs = q.toString();
    // update the address (for sharing / refresh) without reloading the page
    window.history.replaceState(window.history.state, "", qs ? `${basePath}?${qs}` : basePath);
  };

  const typed = parseMax(budget);
  const limit = budget.trim() === "" ? null : typed;
  const shown = sortProducts(limit ? products.filter((p) => p.price <= limit) : products, sort);

  return (
    <>
      <div className="browse-bar">
        <form
          className="budget"
          role="search"
          aria-label="Filter by budget"
          onSubmit={(e) => {
            e.preventDefault();
            go({ max: limit });
          }}
        >
          <label htmlFor={`budget-${basePath}`}>Budget up to</label>
          <span className="budget-input">
            <span aria-hidden="true">$</span>
            <input
              id={`budget-${basePath}`}
              type="number"
              inputMode="decimal"
              min={1}
              step="any"
              placeholder="Any"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              onBlur={() => go({ max: limit })}
            />
          </span>
          {budget && (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setBudget("");
                go({ max: null });
              }}
            >
              CLEAR
            </button>
          )}
        </form>
        <label className="sort-select">
          <span>Sort</span>
          <select value={sort} onChange={(e) => go({ sort: e.target.value as SortId, max: limit })}>
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="muted small" role="status">
        {shown.length} {shown.length === 1 ? "toy" : "toys"}
        {limit ? ` up to $${limit}` : ""}
      </p>
      {shown.length > 0 ? (
        <ProductGrid products={shown} main />
      ) : (
        <p className="panel center">
          Nothing at that price yet.{" "}
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setBudget("");
              go({ max: null });
            }}
          >
            SHOW ALL
          </button>
        </p>
      )}
    </>
  );
}
