import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs, JsonLd } from "@/components/Chrome";
import { ProductGrid } from "@/components/ProductCard";
import { ShopBrowser } from "@/components/ShopBrowser";
import { getCatalog } from "@/lib/catalog";
import { GIFT_GUIDES, guideProducts, guideSubs } from "@/lib/gifts";
import { absUrl, clip, OG_IMAGE, SITE } from "@/lib/site";

type Props = { params: Promise<{ guide: string }> };

export function generateStaticParams() {
  return GIFT_GUIDES.map((g) => ({ guide: g.slug }));
}
export const dynamicParams = false;

const find = (slug: string) => GIFT_GUIDES.find((g) => g.slug === slug)!;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = find((await params).guide);
  const { products } = await getCatalog();
  const first = guideProducts(guide, products)[0];
  const description = clip(`${guide.blurb} Shop fun, trending toys from ${SITE.name}, shipping across Australia.`);
  return {
    title: `${guide.name}: Fun Toy Gift Ideas`,
    description,
    alternates: { canonical: `/gifts/${guide.slug}` },
    openGraph: {
      title: guide.name,
      description,
      url: `/gifts/${guide.slug}`,
      images: first ? [{ url: absUrl(first.images[0].url1254), width: 1254, height: 1254, alt: first.images[0].alt }] : [OG_IMAGE],
    },
  };
}

export default async function GuidePage({ params }: Props) {
  const guide = find((await params).guide);
  const { products } = await getCatalog();
  const items = guideProducts(guide, products);
  const subs = guideSubs(guide, products);
  const url = `${SITE.url}/gifts/${guide.slug}`;
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              name: guide.name,
              url,
              description: guide.blurb,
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
                { "@type": "ListItem", position: 2, name: guide.name, item: url },
              ],
            },
          ],
        }}
      />
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: guide.name }]} />
      <h1 className="h1">{guide.name.toUpperCase()}</h1>
      <p className="lead">{guide.blurb}</p>
      {subs.length > 0 && (
        <nav aria-label={`${guide.name} by recipient`} className="sub-grid">
          {subs.map((s) => (
            <Link key={s.slug} href={`/gifts/${guide.slug}/${s.slug}`} className="panel sub-tile">
              <span className="h4">{s.name.toUpperCase()}</span>
              <span className="muted small">
                {s.items.length} {s.items.length === 1 ? "gift" : "gifts"}
              </span>
            </Link>
          ))}
        </nav>
      )}
      <Suspense fallback={<ProductGrid products={items} main />}>
        <ShopBrowser products={items} basePath={`/gifts/${guide.slug}`} />
      </Suspense>
    </>
  );
}
