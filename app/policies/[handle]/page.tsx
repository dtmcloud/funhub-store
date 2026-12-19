import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, JsonLd } from "@/components/Chrome";
import { getContent, POLICY_LABEL, textOf } from "@/lib/content";
import { clip, SITE } from "@/lib/site";

type Props = { params: Promise<{ handle: string }> };

// Policies come from Shopify admin > Settings > Policies (built into static pages)
export async function generateStaticParams() {
  const { policies } = await getContent();
  // static export needs at least one page: show a "coming soon" refund page until policies exist
  return policies.length ? policies.map((p) => ({ handle: p.handle })) : [{ handle: "refund-policy" }];
}
export const dynamicParams = false;

async function find(handle: string) {
  return (await getContent()).policies.find((p) => p.handle === handle);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const p = await find(handle);
  if (!p) return { title: POLICY_LABEL[handle] ?? "Policy", robots: { index: false, follow: true } };
  return {
    title: p.title,
    description: clip(textOf(p.body)),
    alternates: { canonical: `/policies/${p.handle}` },
  };
}

export default async function PolicyPage({ params }: Props) {
  const { handle } = await params;
  const p = await find(handle);
  const { policies } = await getContent();
  const title = p?.title ?? POLICY_LABEL[handle] ?? "Policy";
  return (
    <>
      {p && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: p.title,
            url: `${SITE.url}/policies/${p.handle}`,
            publisher: { "@id": `${SITE.url}/#organization` },
          }}
        />
      )}
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: title }]} />
      <h1 className="h1">{title.toUpperCase()}</h1>
      <div className="panel rich-text">
        {p ? (
          // written by the shop owner in Shopify admin
          <div dangerouslySetInnerHTML={{ __html: p.body }} />
        ) : (
          <p>This page is coming soon.</p>
        )}
      </div>
      {policies.length > 1 && (
        <nav aria-label="Store policies" className="chips policy-chips">
          {policies.map((x) => (
            <Link key={x.handle} href={`/policies/${x.handle}`} className={`chip ${x.handle === handle ? "active" : ""}`}>
              {(POLICY_LABEL[x.handle] ?? x.title).toUpperCase()}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
