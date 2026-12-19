import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, JsonLd } from "@/components/Chrome";
import { dateFmt, getContent, textOf } from "@/lib/content";
import { clip, OG_IMAGE, SITE } from "@/lib/site";

type Props = { params: Promise<{ handle: string }> };

// Posts come from Shopify admin > Online Store > Blog posts (built into static pages)
export async function generateStaticParams() {
  const { articles } = await getContent();
  // static export needs at least one page: a hidden placeholder until the first post exists
  return articles.length ? articles.map((a) => ({ handle: a.handle })) : [{ handle: "coming-soon" }];
}
export const dynamicParams = false;

async function find(handle: string) {
  return (await getContent()).articles.find((a) => a.handle === handle);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await find((await params).handle);
  if (!a) return { title: "Coming soon", robots: { index: false, follow: true } };
  const description = clip(a.seoDescription || a.excerpt || textOf(a.contentHtml));
  const image = a.image ? { url: a.image.url, width: a.image.width, height: a.image.height, alt: a.image.alt } : OG_IMAGE;
  return {
    title: a.seoTitle ? { absolute: a.seoTitle } : a.title,
    description,
    alternates: { canonical: `/blog/${a.handle}` },
    openGraph: {
      type: "article",
      title: a.title,
      description,
      url: `/blog/${a.handle}`,
      publishedTime: a.publishedAt,
      authors: [a.author],
      tags: a.tags,
      images: [image],
    },
    twitter: { card: "summary_large_image", images: [image.url] },
  };
}

export default async function ArticlePage({ params }: Props) {
  const a = await find((await params).handle);
  if (!a) {
    return (
      <div className="panel center">
        <p className="h3">COMING SOON</p>
        <Link href="/blog" className="btn">
          BACK TO GIFT GUIDES
        </Link>
      </div>
    );
  }
  const url = `${SITE.url}/blog/${a.handle}`;
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "BlogPosting",
              headline: a.title,
              description: clip(a.seoDescription || a.excerpt),
              url,
              mainEntityOfPage: url,
              datePublished: a.publishedAt,
              inLanguage: "en-AU",
              author: { "@type": "Person", name: a.author },
              publisher: { "@id": `${SITE.url}/#organization` },
              ...(a.image && { image: [a.image.url] }),
              ...(a.tags.length && { keywords: a.tags.join(", ") }),
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
                { "@type": "ListItem", position: 2, name: "Gift guides", item: `${SITE.url}/blog` },
                { "@type": "ListItem", position: 3, name: a.title, item: url },
              ],
            },
          ],
        }}
      />
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Gift guides", href: "/blog" }, { name: a.title }]} />
      <article className="post">
        <p className="muted small">
          {dateFmt(a.publishedAt)} · {a.author}
        </p>
        <h1 className="h1">{a.title}</h1>
        {a.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="photo post-hero"
            src={a.image.url}
            alt={a.image.alt}
            width={a.image.width}
            height={a.image.height}
            fetchPriority="high"
            decoding="async"
          />
        )}
        {/* written by the shop owner in Shopify admin */}
        <div className="panel rich-text" dangerouslySetInnerHTML={{ __html: a.contentHtml }} />
        <div className="post-cta panel">
          <p className="h3">ONE GIFT, TWO SMILES</p>
          <p>Find a little squishy that says &ldquo;I was thinking of you&rdquo;.</p>
          <Link href="/shop" className="btn btn-primary">
            SHOP GIFTS
          </Link>
        </div>
      </article>
    </>
  );
}
