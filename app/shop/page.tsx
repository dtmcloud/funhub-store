import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Chrome";
import { ProductGrid } from "@/components/ProductCard";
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
      <p className="lead">{products.length} fun toys, ready to make someone smile</p>
      <nav aria-label="Categories" className="chips">
        <Link href="/shop" className="chip active">
          ALL
        </Link>
        {categories.map((c) => (
          <Link key={c.slug} href={`/category/${c.slug}`} className="chip">
            {c.name.toUpperCase()}
          </Link>
        ))}
      </nav>
      <ProductGrid products={products} main />
    </>
  );
}
