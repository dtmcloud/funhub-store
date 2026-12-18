import type { Metadata } from "next";
import Link from "next/link";
import ProductImage from "@/components/ProductImage";
import { ProductGrid } from "@/components/ProductCard";
import { featured, getCatalog, inCategory } from "@/lib/catalog";

export const metadata: Metadata = {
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
          <p className="eyebrow">NEW DROP - FOOD SQUISHIES</p>
          <h1 className="h1">SQUEEZE AWAY THE STRESS</h1>
          <p className="lead">
            Crackly sweet potatoes, gooey eggs, dreamy taro and glossy chicks. Squishy toys for your desk, bag or
            classroom.
          </p>
          <div className="hero-cta">
            <Link href="/shop" className="btn btn-primary">
              SHOP ALL
            </Link>
            <Link href="/category/food" className="btn">
              FOOD SQUISHIES
            </Link>
          </div>
        </div>

        <div className="hero-collage">
          <Link href={`/products/${main.slug}`} className="hero-shot hero-main" aria-label={main.name}>
            <ProductImage image={main.images[0]} sizes="(max-width: 860px) 70vw, 420px" priority />
            <span className="hero-tag">{main.name}</span>
          </Link>
          {sideA && (
            <Link href={`/products/${sideA.slug}`} className="hero-shot hero-side hero-side-a" aria-label={sideA.name}>
              <ProductImage image={sideA.images[0]} sizes="(max-width: 860px) 40vw, 220px" priority />
            </Link>
          )}
          {sideB && (
            <Link href={`/products/${sideB.slug}`} className="hero-shot hero-side hero-side-b" aria-label={sideB.name}>
              <ProductImage image={sideB.images[0]} sizes="(max-width: 860px) 40vw, 220px" priority />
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

      <section className="perks">
        <div className="panel">
          <p className="h4">&#9733; FAST DISPATCH</p>
          <p className="muted">Orders ship from Sydney within 1 business day.</p>
        </div>
        <div className="panel">
          <p className="h4">&#9829; 30-DAY RETURNS</p>
          <p className="muted">Changed your mind? Respawn it.</p>
        </div>
        <div className="panel">
          <p className="h4">&#9670; SAFE MATERIALS</p>
          <p className="muted">Non-toxic, latex-free materials.</p>
        </div>
      </section>
    </>
  );
}
