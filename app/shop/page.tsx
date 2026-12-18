import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Chrome";
import { ProductGrid } from "@/components/ProductCard";
import { getCatalog } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Shop all",
  description: "Shop every Funhub squishy — fried egg, duck egg, sweet potato, taro and milk squishies, glossy chicks and multi-packs. Fast shipping across Australia.",
  alternates: { canonical: "/shop" },
};

export default async function ShopPage() {
  const { products, categories } = await getCatalog();
  return (
    <>
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Shop" }]} />
      <h1 className="h1">ALL SQUISHIES</h1>
      <p className="lead">{products.length} squishies to squeeze</p>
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
      <ProductGrid products={products} />
    </>
  );
}
