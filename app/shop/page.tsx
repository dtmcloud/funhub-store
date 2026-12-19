import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Chrome";
import { ProductGrid } from "@/components/ProductCard";
import { getCatalog } from "@/lib/catalog";
import { OG_IMAGE } from "@/lib/site";

const DESCRIPTION =
  "Shop every Funhub squishy toy: food squishies, cute critters and multi-packs. Fun gifts for the people you love, shipping across Australia.";

export const metadata: Metadata = {
  title: "Shop All Squishy Toys & Gifts",
  description: DESCRIPTION,
  alternates: { canonical: "/shop" },
  openGraph: { title: "Shop all squishy toys", description: DESCRIPTION, url: "/shop", images: [OG_IMAGE] },
};

export default async function ShopPage() {
  const { products, categories } = await getCatalog();
  return (
    <>
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Shop" }]} />
      <h1 className="h1">ALL SQUISHIES</h1>
      <p className="lead">{products.length} squishy gifts, ready to make someone smile</p>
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
