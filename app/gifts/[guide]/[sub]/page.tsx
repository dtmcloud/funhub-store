import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs, JsonLd } from "@/components/Chrome";
import { ProductGrid } from "@/components/ProductCard";
import { ShopBrowser } from "@/components/ShopBrowser";
import { getCatalog } from "@/lib/catalog";
import { GIFT_GUIDES, guideSubs } from "@/lib/gifts";
import { absUrl, clip, OG_IMAGE, SITE } from "@/lib/site";

type Props = { params: Promise<{ guide: string; sub: string }> };

// one page per subcategory that has toys in it
export async function generateStaticParams() {
  const { products } = await getCatalog();
  const params = GIFT_GUIDES.flatMap((g) => guideSubs(g, products).map((s) => ({ guide: g.slug, sub: s.slug })));
  // static export needs at least one page per route
  return params.length ? params : [{ guide: GIFT_GUIDES[0].slug, sub: GIFT_GUIDES[0].subs[0].slug }];
}
export const dynamicParams = false;

async function find(guideSlug: string, subSlug: string) {
  const guide = GIFT_GUIDES.find((g) => g.slug === guideSlug)!;
  const { products } = await getCatalog();
  const subs = guideSubs(guide, products);
  return { guide, subs, sub: subs.find((s) => s.slug === subSlug) ?? null, rawSub: guide.subs.find((s) => s.slug === subSlug)! };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const { guide, sub, rawSub } = await find(p.guide, p.sub);
  const title = `${guide.name} ${rawSub.name}`;
  if (!sub) return { title, robots: { index: false, follow: true } };
  const first = sub.items[0];
  const description = clip(`${sub.blurb} ${guide.blurb} From ${SITE.name}, shipping across Australia.`);
  return {
    title,
    description,
    alternates: { canonical: `/gifts/${guide.slug}/${sub.slug}` },
    openGraph: {
      title,
      description,
      url: `/gifts/${guide.slug}/${sub.slug}`,
      images: first ? [{ url: absUrl(first.images[0].url1254), width: 1254, height: 1254, alt: first.images[0].alt }] : [OG_IMAGE],
    },
  };
}

export default async function GuideSubPage({ params }: Props) {
  const p = await params;
  const { guide, subs, sub, rawSub } = await find(p.guide, p.sub);
  const base = `/gifts/${guide.slug}`;
  const url = `${SITE.url}${base}/${rawSub.slug}`;
  return (
    <>
      {sub && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
              { "@type": "ListItem", position: 2, name: guide.name, item: `${SITE.url}${base}` },
              { "@type": "ListItem", position: 3, name: rawSub.name, item: url },
            ],
          }}
        />
      )}
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: guide.name, href: base }, { name: rawSub.name }]} />
      <h1 className="h1">
        {guide.short.toUpperCase()} GIFTS {rawSub.name.toUpperCase()}
      </h1>
      <p className="lead">{rawSub.blurb}</p>
      <nav aria-label={`${guide.name} by recipient`} className="chips">
        <Link href={base} className="chip">
          ALL
        </Link>
        {subs.map((s) => (
          <Link key={s.slug} href={`${base}/${s.slug}`} className={`chip ${s.slug === rawSub.slug ? "active" : ""}`}>
            {s.name.toUpperCase()}
          </Link>
        ))}
      </nav>
      {sub ? (
        <Suspense fallback={<ProductGrid products={sub.items} main />}>
          <ShopBrowser products={sub.items} basePath={`${base}/${sub.slug}`} />
        </Suspense>
      ) : (
        <p className="panel center">
          Gifts are on the way.{" "}
          <Link href={base} className="text-link">
            See all {guide.name.toLowerCase()}
          </Link>
        </p>
      )}
    </>
  );
}
