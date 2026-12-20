import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs, JsonLd } from "@/components/Chrome";
import { Suspense } from "react";
import { ProductGrid } from "@/components/ProductCard";
import { ShopBrowser } from "@/components/ShopBrowser";
import { getCatalog, getCategory, inCategory } from "@/lib/catalog";
import { absUrl, clip, OG_IMAGE, SITE } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

// Pre-render every category at build time (static HTML = fastest TTFB)
export async function generateStaticParams() {
  const { categories } = await getCatalog();
  return categories.map((c) => ({ slug: c.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const cat = await getCategory(slug);
  if (!cat) return {};
  const { products } = await getCatalog();
  const first = inCategory(products, slug)[0];
  const description = clip(`${cat.blurb} Fun, trending toys and gifts from ${SITE.name}, shipping across Australia.`);
  return {
    title: `${cat.name}: Fun Toys & Gifts`,
    description,
    alternates: { canonical: `/category/${cat.slug}` },
    openGraph: {
      title: cat.name,
      description,
      url: `/category/${cat.slug}`,
      images: first
        ? [{ url: absUrl(first.images[0].url1254), width: 1254, height: 1254, alt: first.images[0].alt }]
        : [OG_IMAGE],
    },
  };
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const cat = await getCategory(slug);
  if (!cat) notFound();
  const { products, categories } = await getCatalog();
  const items = inCategory(products, slug);

  const url = `${SITE.url}/category/${cat.slug}`;
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              name: cat.name,
              url,
              description: cat.blurb,
              mainEntity: {
                "@type": "ItemList",
                itemListElement: items.map((p, i) => ({
                  "@type": "ListItem",
                  position: i + 1,
                  url: `${SITE.url}/products/${p.slug}`,
                  name: p.name,
                })),
              },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
                { "@type": "ListItem", position: 2, name: "Shop", item: `${SITE.url}/shop` },
                { "@type": "ListItem", position: 3, name: cat.name, item: url },
              ],
            },
          ],
        }}
      />
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Shop", href: "/shop" }, { name: cat.name }]} />
      <h1 className="h1">{cat.name.toUpperCase()}</h1>
      <p className="lead">{cat.blurb}</p>
      <nav aria-label="Toy types" className="chips">
        <Link href="/shop" className="chip">
          ALL
        </Link>
        {categories.map((c) => (
          <Link key={c.slug} href={`/category/${c.slug}`} className={`chip ${c.slug === slug ? "active" : ""}`}>
            {c.name.toUpperCase()}
          </Link>
        ))}
      </nav>
      <Suspense fallback={<ProductGrid products={items} main />}>
        <ShopBrowser products={items} basePath={`/category/${cat.slug}`} />
      </Suspense>
    </>
  );
}
