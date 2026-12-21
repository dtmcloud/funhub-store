import type { Metadata } from "next";
import Link from "next/link";
import ProductImage from "@/components/ProductImage";
import { ProductGrid } from "@/components/ProductCard";
import { featured, getCatalog, inCategory } from "@/lib/catalog";
import { GIFT_GUIDES, guideSubs } from "@/lib/gifts";
import { sortProducts } from "@/lib/products";

export const metadata: Metadata = {
  // the home page uses the site-wide title and description from layout.tsx
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const { products, categories } = await getCatalog();
  // Big photos at the top: the first 3 products tagged "featured" in Shopify (then any others)
  const picks: typeof products = [];
  for (const p of [...featured(products), ...products]) {
    if (picks.length >= 3) break;
    if (!picks.includes(p)) picks.push(p);
  }
  const main = picks[0];
  // Trending = products tagged "featured" (or the first few if none are tagged yet)
  const trending = (featured(products).length ? featured(products) : products).slice(0, 8);
  // New in = most recently added that aren't already in Trending
  const newIn = sortProducts(products, "new")
    .filter((p) => !trending.includes(p))
    .slice(0, 4);
  const birthdaySubs = guideSubs(GIFT_GUIDES[0], products);
  const sideA = picks.at(1);
  const sideB = picks.at(2);

  return (
    <>
      <section className="hero panel">
        <div className="hero-copy">
          <p className="eyebrow">VIRAL TOYS &amp; GIFTS &middot; AUSTRALIA</p>
          <h1 className="h1">ONE GIFT, TWO SMILES</h1>
          <p className="lead">
            The fun, trending toys everyone&apos;s talking about, picked to make the people you love smile.
          </p>
          <div className="hero-cta">
            <Link href="/shop" className="btn btn-primary">
              SHOP GIFTS
            </Link>
            <Link href="/about" className="btn">
              OUR STORY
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

      <section aria-labelledby="cats">
        <div className="section-head">
          <h2 id="cats" className="h2">
            SHOP BY TYPE
          </h2>
          <Link href="/shop" className="more">
            ALL TOYS &#9654;
          </Link>
        </div>
        <div className="cat-grid">
          {categories.map((c) => {
            const items = inCategory(products, c.slug);
            const first = items[0];
            return (
              <Link key={c.slug} href={`/category/${c.slug}`} className="panel cat-tile">
                {first && <ProductImage image={first.images[0]} sizes="120px" className="cat-photo" />}
                <span className="h4">{c.name.toUpperCase()}</span>
                <span className="muted small">
                  {items.length} {items.length === 1 ? "toy" : "toys"}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="trending">
        <div className="section-head">
          <h2 id="trending" className="h2">
            TRENDING NOW
          </h2>
          <Link href="/shop" className="more">
            VIEW ALL &#9654;
          </Link>
        </div>
        <ProductGrid products={trending} />
      </section>

      {newIn.length > 0 && (
        <section aria-labelledby="new-in">
          <div className="section-head">
            <h2 id="new-in" className="h2">
              NEW IN
            </h2>
            {/* full page load so the shop reads ?sort=new */}
            <a href="/shop?sort=new" className="more">
              VIEW ALL &#9654;
            </a>
          </div>
          <ProductGrid products={newIn} />
        </section>
      )}

      <section aria-labelledby="birthday">
        <div className="section-head">
          <h2 id="birthday" className="h2">
            BIRTHDAY GIFTS
          </h2>
          <Link href="/gifts/birthday" className="more">
            VIEW ALL &#9654;
          </Link>
        </div>
        <div className="sub-grid">
          {birthdaySubs.map((s) => (
            <Link key={s.slug} href={`/gifts/birthday/${s.slug}`} className="panel sub-tile">
              <span className="h4">{s.name.toUpperCase()}</span>
              <span className="muted small">
                {s.items.length} {s.items.length === 1 ? "gift" : "gifts"}
              </span>
            </Link>
          ))}
          {birthdaySubs.length === 0 && (
            <Link href="/gifts/birthday" className="panel sub-tile">
              <span className="h4">ALL BIRTHDAY GIFTS</span>
            </Link>
          )}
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
