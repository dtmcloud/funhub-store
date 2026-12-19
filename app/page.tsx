import type { Metadata } from "next";
import Link from "next/link";
import ProductImage from "@/components/ProductImage";
import { ProductGrid } from "@/components/ProductCard";
import { featured, getCatalog, inCategory } from "@/lib/catalog";

export const metadata: Metadata = {
  // the home page uses the site-wide title and description from layout.tsx
  alternates: { canonical: "/" },
};

// Hero collage picks these products first (by Shopify handle); falls back to featured ones
const HERO_PICKS = ["sweet-potato-squishy", "chick-squishy", "fried-egg-squishy"];

export default async function HomePage() {
  const { products, categories } = await getCatalog();
  const picks = HERO_PICKS.map((s) => products.find((p) => p.slug === s)).filter((p) => p !== undefined);
  for (const p of [...featured(products), ...products]) {
    if (picks.length >= 3) break;
    if (!picks.includes(p)) picks.push(p);
  }
  const main = picks[0];
  const sideA = picks.at(1);
  const sideB = picks.at(2);

  return (
    <>
      <section className="hero panel">
        <div className="hero-copy">
          <p className="eyebrow">SQUISHY TOYS &amp; GIFTS &middot; AUSTRALIA</p>
          <h1 className="h1">ONE GIFT, TWO SMILES</h1>
          <p className="lead">
            Soft, squishy toys for the people you love. Fun to give, and even more fun to squeeze.
          </p>
          <div className="hero-cta">
            <Link href="/shop" className="btn btn-primary">
              SHOP GIFTS
            </Link>
            <Link href="/category/food" className="btn">
              FOOD SQUISHIES
            </Link>
          </div>
        </div>

        <div className="hero-collage">
          <Link href={`/products/${main.slug}`} className="hero-shot hero-main" aria-label={main.name}>
            <ProductImage image={main.images[0]} sizes="(max-width: 860px) 55vw, 420px" priority />
            <span className="hero-tag">{main.name}</span>
          </Link>
          {sideA && (
            <Link href={`/products/${sideA.slug}`} className="hero-shot hero-side hero-side-a" aria-label={sideA.name}>
              <ProductImage image={sideA.images[0]} sizes="(max-width: 860px) 28vw, 220px" eager />
            </Link>
          )}
          {sideB && (
            <Link href={`/products/${sideB.slug}`} className="hero-shot hero-side hero-side-b" aria-label={sideB.name}>
              <ProductImage image={sideB.images[0]} sizes="(max-width: 860px) 28vw, 220px" eager />
            </Link>
          )}
        </div>
      </section>

      <section aria-labelledby="featured">
        <div className="section-head">
          <h2 id="featured" className="h2">
            BEST SQUEEZERS
          </h2>
          <Link href="/shop" className="more">
            VIEW ALL &#9654;
          </Link>
        </div>
        <ProductGrid products={featured(products)} />
      </section>

      <section aria-labelledby="cats">
        <h2 id="cats" className="h2">
          PICK YOUR SQUEEZE
        </h2>
        <div className="cat-grid">
          {categories.map((c) => {
            const items = inCategory(products, c.slug);
            const first = items[0];
            return (
              <Link key={c.slug} href={`/category/${c.slug}`} className="panel cat-tile">
                {first && <ProductImage image={first.images[0]} sizes="120px" className="cat-photo" />}
                <span className="h4">{c.name.toUpperCase()}</span>
                <span className="muted small">
                  {items.length} {items.length === 1 ? "item" : "items"}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="perks" aria-label="Why Funhub">
        <div className="panel">
          <p className="h4">&#9829; ONE GIFT, TWO SMILES</p>
          <p className="muted">Toys picked to make the people you love smile.</p>
        </div>
        <div className="panel">
          <p className="h4">&#9733; AUSTRALIAN BASED</p>
          <p className="muted">A small Australian company, shipping Australia-wide.</p>
        </div>
        <div className="panel">
          <p className="h4">&#9670; FREE SHIPPING OVER $100</p>
          <p className="muted">On orders over $100 anywhere in Australia.</p>
        </div>
      </section>
    </>
  );
}
