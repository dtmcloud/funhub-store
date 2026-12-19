import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/CartBits";
import { Breadcrumbs, JsonLd } from "@/components/Chrome";
import ProductImage from "@/components/ProductImage";
import { ProductGrid } from "@/components/ProductCard";
import { featured, getCatalog, getCategory, getProduct, inCategory } from "@/lib/catalog";
import { formatPrice, toCartItem } from "@/lib/products";
import { absUrl as abs, clip, SITE } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };


export async function generateStaticParams() {
  const { products } = await getCatalog();
  return products.map((p) => ({ slug: p.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return {};
  const description = clip(p.seoDescription || `${p.tagline} ${p.description}`);
  const img = p.images[0];
  return {
    // a Shopify SEO title is used exactly as written (it usually already ends in "| Funhub")
    title: p.seoTitle ? { absolute: p.seoTitle } : `${p.name}: Squishy Toy Gift`,
    description,
    alternates: { canonical: `/products/${p.slug}` },
    openGraph: {
      title: p.name,
      description,
      url: `/products/${p.slug}`,
      type: "website",
      images: [{ url: abs(img.url1254), width: 1254, height: 1254, alt: img.alt }],
    },
    twitter: { card: "summary_large_image", images: [abs(img.url1254)] },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p) notFound();
  const cat = (await getCategory(p.category))!;
  const { products } = await getCatalog();

  // same-category items first; top up with featured products for small categories
  const sameCat = inCategory(products, p.category).filter((x) => x.slug !== p.slug);
  const related = (
    sameCat.length >= 2
      ? sameCat
      : [...sameCat, ...featured(products).filter((x) => x.slug !== p.slug && x.category !== p.category)]
  ).slice(0, 4);
  const url = `${SITE.url}/products/${p.slug}`;

  return (
    <>
      {/* Product + Breadcrumb structured data for Google rich results */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: p.name,
          description: p.description,
          sku: p.slug,
          category: cat.name,
          image: p.images.map((img) => abs(img.url1254)),
          brand: { "@type": "Brand", name: SITE.name },
          url,
          offers: {
            "@type": "Offer",
            url,
            priceCurrency: "AUD",
            price: p.price.toFixed(2),
            availability: p.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            itemCondition: "https://schema.org/NewCondition",
            seller: { "@id": `${SITE.url}/#organization` },
          },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
            { "@type": "ListItem", position: 2, name: cat.name, item: `${SITE.url}/category/${cat.slug}` },
            { "@type": "ListItem", position: 3, name: p.name, item: url },
          ],
        }}
      />

      <Breadcrumbs
        items={[
          { name: "Home", href: "/" },
          { name: cat.name, href: `/category/${cat.slug}` },
          { name: p.name },
        ]}
      />

      <section className="pdp">
        <div className="pdp-gallery">
          <div className="panel pdp-art">
            <ProductImage image={p.images[0]} sizes="(max-width: 860px) 100vw, 560px" priority />
          </div>
          {p.images.length > 1 && (
            <div className="pdp-thumbs">
              {p.images.slice(1).map((img) => (
                <div key={img.url640} className="panel pdp-thumb">
                  <ProductImage image={img} sizes="(max-width: 860px) 86vw, 270px" />
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="pdp-info">
          <h1 className="h1">{p.name.toUpperCase()}</h1>
          <p className="pdp-price">{formatPrice(p.price)}</p>
          <p className="lead">{p.tagline}</p>
          <p>{p.description}</p>
          <AddToCart item={toCartItem(p)} available={p.available} />
          <ul className="specs">
            <li>&#9654; A gift that makes two smiles</li>
            <li>&#9654; Dispatched in {SITE.dispatch}</li>
            <li>&#9654; Free shipping over $100</li>
          </ul>
        </div>
      </section>

      {related.length > 0 && (
        <section aria-labelledby="related">
          <h2 id="related" className="h2">
            YOU MIGHT ALSO SQUEEZE
          </h2>
          <ProductGrid products={related} />
        </section>
      )}
    </>
  );
}
