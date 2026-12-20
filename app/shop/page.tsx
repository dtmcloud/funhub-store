import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Chrome";
import { Suspense } from "react";
import { ProductGrid } from "@/components/ProductCard";
import { ShopBrowser } from "@/components/ShopBrowser";
import { getCatalog } from "@/lib/catalog";
import { OG_IMAGE } from "@/lib/site";

const DESCRIPTION =
  "Shop every Funhub toy: viral and trending toys, squishies and more. Fun gifts for the people you love, shipping across Australia.";

export const metadata: Metadata = {
  title: "Shop All Viral Toys & Gifts",
  description: DESCRIPTION,
  alternates: { canonical: "/shop" },
  openGraph: { title: "Shop all toys", description: DESCRIPTION, url: "/shop", images: [OG_IMAGE] },
};

export default async function ShopPage() {
  const { products, categories } = await getCatalog();
  return (
    <>
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Shop" }]} />
      <h1 className="h1">ALL TOYS</h1>
      <p className="lead">Fun, trending toys, ready to make someone smile</p>
      <nav aria-label="Toy types" className="chips">
        <Link href="/shop" className="chip active">
          ALL
        </Link>
        {categories.map((c) => (
          <Link key={c.slug} href={`/category/${c.slug}`} className="chip">
            {c.name.toUpperCase()}
          </Link>
        ))}
      </nav>
      {/* the full list is in the page itself (for Google and slow phones); sorting and price
          filters switch on once the page has loaded */}
      <Suspense fallback={<ProductGrid products={products} main />}>
        <ShopBrowser products={products} basePath="/shop" />
      </Suspense>
    </>
  );
}
