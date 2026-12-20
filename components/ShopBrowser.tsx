"use client";

// Sort + price filter for the shop and category pages. Choices live in the address
// (?sort=new&price=under-20) so menu links like "New in" and "Gifts under $20" work and can be
// shared. Without JavaScript (and for Google) the full list is shown.
import { useRouter, useSearchParams } from "next/navigation";
import { ProductGrid } from "./ProductCard";
import { PRICE_BANDS, SORTS, sortProducts, type PriceBand, type Product, type SortId } from "@/lib/products";

export function ShopBrowser({ products, basePath }: { products: Product[]; basePath: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const sort = (SORTS.find((s) => s.id === params.get("sort"))?.id ?? "featured") as SortId;
  const price = (PRICE_BANDS.find((b) => b.id === params.get("price"))?.id ?? null) as PriceBand | null;

  const set = (next: { sort?: SortId; price?: PriceBand | null }) => {
    const q = new URLSearchParams();
    const s = next.sort ?? sort;
    const p = next.price === undefined ? price : next.price;
    if (s !== "featured") q.set("sort", s);
    if (p) q.set("price", p);
    const qs = q.toString();
    router.replace(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
  };

  const band = PRICE_BANDS.find((b) => b.id === price);
  const shown = sortProducts(band ? products.filter((p) => band.test(p.price)) : products, sort);
  // only offer price ranges that have something in them
  const bands = PRICE_BANDS.filter((b) => products.some((p) => b.test(p.price)));

  return (
    <>
      <div className="browse-bar">
        {bands.length > 1 && (
          <div className="chips price-chips" role="group" aria-label="Filter by price">
            <button type="button" className={`chip ${!price ? "active" : ""}`} aria-pressed={!price} onClick={() => set({ price: null })}>
              ANY PRICE
            </button>
            {bands.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`chip ${price === b.id ? "active" : ""}`}
                aria-pressed={price === b.id}
                onClick={() => set({ price: b.id })}
              >
                {b.label.toUpperCase()}
              </button>
            ))}
          </div>
        )}
        <label className="sort-select">
          <span>Sort</span>
          <select value={sort} onChange={(e) => set({ sort: e.target.value as SortId })}>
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
        {band ? ` ${band.label.toLowerCase()}` : ""}
      </p>
      {shown.length > 0 ? (
        <ProductGrid products={shown} main />
      ) : (
        <p className="panel center">
          Nothing in this price range yet.{" "}
          <button type="button" className="link-btn" onClick={() => set({ price: null })}>
            SHOW ALL
          </button>
        </p>
      )}
    </>
  );
}
