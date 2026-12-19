import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, JsonLd } from "@/components/Chrome";
import { dateFmt, getContent } from "@/lib/content";
import { OG_IMAGE, SITE } from "@/lib/site";

const DESCRIPTION =
  "Gift guides and stories from Funhub: fun squishy gift ideas for the people you love, from an Australian team. One gift, two smiles.";

export async function generateMetadata(): Promise<Metadata> {
  const { articles } = await getContent();
  return {
    title: "Gift Guides & Stories",
    description: DESCRIPTION,
    alternates: { canonical: "/blog" },
    openGraph: { title: `${SITE.name} gift guides`, description: DESCRIPTION, url: "/blog", images: [OG_IMAGE] },
    // until the first post is published, keep the empty page out of Google
    ...(articles.length === 0 && { robots: { index: false, follow: true } }),
  };
}

export default async function BlogPage() {
  const { articles } = await getContent();
  return (
    <>
      {articles.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "Blog",
            name: `${SITE.name} gift guides`,
            url: `${SITE.url}/blog`,
            publisher: { "@id": `${SITE.url}/#organization` },
            blogPost: articles.slice(0, 20).map((a) => ({
              "@type": "BlogPosting",
              headline: a.title,
              url: `${SITE.url}/blog/${a.handle}`,
              datePublished: a.publishedAt,
            })),
          }}
        />
      )}
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Gift guides" }]} />
      <h1 className="h1">GIFT GUIDES &amp; STORIES</h1>
      {articles.length === 0 ? (
        <div className="panel center">
          <p className="h3">COMING SOON</p>
          <p className="muted">Gift ideas and stories are on the way.</p>
          <Link href="/shop" className="btn btn-primary">
            SHOP GIFTS
          </Link>
        </div>
      ) : (
        <ul className="posts">
          {articles.map((a, i) => (
            <li key={a.handle} className="panel post-card">
              {a.image && (
                <Link href={`/blog/${a.handle}`} className="post-art" tabIndex={-1} aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="photo"
                    src={a.image.url}
                    alt=""
                    width={a.image.width}
                    height={a.image.height}
                    loading={i < 2 ? "eager" : "lazy"}
                    decoding="async"
                  />
                </Link>
              )}
              <div className="post-body">
                <p className="muted small">{dateFmt(a.publishedAt)}</p>
                <h2 className="h3">
                  <Link href={`/blog/${a.handle}`}>{a.title}</Link>
                </h2>
                <p>{a.excerpt}</p>
                <Link href={`/blog/${a.handle}`} className="text-link">
                  Read more →
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
