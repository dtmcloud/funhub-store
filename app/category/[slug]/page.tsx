import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Chrome";
import { ProductGrid } from "@/components/ProductCard";
import { getCatalog, getCategory, inCategory } from "@/lib/catalog";

type Props = { params: Promise<{ slug: string }> };

// Pre-render every category at build time (static HTML = fastest TTFB)
export async function generateStaticParams() {
  const { categories } = await getCatalog();
  return categories.map((c) => ({ slug: c.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const cat = await getCategory((await params).slug);
  if (!cat) return {};
  return {
    title: cat.name,
    description: cat.blurb,
    alternates: { canonical: `/category/${cat.slug}` },
    openGraph: { title: cat.name, description: cat.blurb, url: `/category/${cat.slug}` },
  };
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const cat = await getCategory(slug);
  if (!cat) notFound();
  const { products, categories } = await getCatalog();
  const items = inCategory(products, slug);

  return (
    <>
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Shop", href: "/shop" }, { name: cat.name }]} />
      <h1 className="h1">{cat.name.toUpperCase()}</h1>
      <p className="lead">{cat.blurb}</p>
      <nav aria-label="Categories" className="chips">
        <Link href="/shop" className="chip">
          ALL
        </Link>
        {categories.map((c) => (
          <Link key={c.slug} href={`/category/${c.slug}`} className={`chip ${c.slug === slug ? "active" : ""}`}>
            {c.name.toUpperCase()}
          </Link>
        ))}
      </nav>
      <ProductGrid products={items} />
    </>
  );
}
