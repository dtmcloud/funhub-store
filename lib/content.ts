// Store pages written in Shopify admin, loaded once per build:
//   Settings > Policies        -> /policies/<handle>  (refund, shipping, privacy, terms)
//   Online Store > Blog posts  -> /blog and /blog/<handle>
// Nothing here is required: if a policy or post doesn't exist yet, it simply isn't shown.
import "server-only";
import { shopifyEnabled, storefront } from "./shopify";

export type Policy = { handle: string; title: string; body: string };
export type Article = {
  handle: string;
  title: string;
  excerpt: string;
  contentHtml: string;
  publishedAt: string;
  author: string;
  tags: string[];
  image: { url: string; alt: string; width: number; height: number } | null;
  seoTitle: string | null;
  seoDescription: string | null;
};
export type StoreContent = { policies: Policy[]; articles: Article[] };

const POLICY_FIELDS = "handle title body";
const QUERY = `
query StoreContent {
  shop {
    refundPolicy { ${POLICY_FIELDS} }
    shippingPolicy { ${POLICY_FIELDS} }
    privacyPolicy { ${POLICY_FIELDS} }
    termsOfService { ${POLICY_FIELDS} }
  }
  articles(first: 100, sortKey: PUBLISHED_AT, reverse: true) {
    nodes {
      handle title excerpt contentHtml publishedAt tags
      authorV2 { name }
      image { url(transform: { maxWidth: 1200, preferredContentType: WEBP }) altText width height }
      seo { title description }
    }
  }
}`;

type Raw = {
  shop: Record<string, Policy | null>;
  articles: {
    nodes: {
      handle: string;
      title: string;
      excerpt: string | null;
      contentHtml: string;
      publishedAt: string;
      tags: string[];
      authorV2: { name: string } | null;
      image: { url: string; altText: string | null; width: number; height: number } | null;
      seo: { title: string | null; description: string | null } | null;
    }[];
  };
};

/** Shopify returns policies as HTML; a plain-text summary is handy for descriptions. */
export const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

let cached: Promise<StoreContent> | null = null;

export function getContent(): Promise<StoreContent> {
  cached ??= (async () => {
    if (!shopifyEnabled) return { policies: [], articles: [] };
    try {
      const d = await storefront<Raw>(QUERY);
      // the contact-information policy is replaced by the site's own /contact page
      const policies = Object.values(d.shop).filter(
        (p): p is Policy => !!p && p.body.trim().length > 0 && p.handle !== "contact-information",
      );
      const articles = d.articles.nodes.map((a) => ({
        handle: a.handle,
        title: a.title,
        excerpt: a.excerpt || textOf(a.contentHtml).slice(0, 200),
        contentHtml: a.contentHtml,
        publishedAt: a.publishedAt,
        author: a.authorV2?.name ?? "Funhub",
        tags: a.tags,
        image: a.image ? { url: a.image.url, alt: a.image.altText || a.title, width: a.image.width, height: a.image.height } : null,
        seoTitle: a.seo?.title || null,
        seoDescription: a.seo?.description || null,
      }));
      return { policies, articles };
    } catch (e) {
      // optional content: never break the shop build over it
      console.warn("[content] couldn't load policies/blog from Shopify:", e instanceof Error ? e.message : e);
      return { policies: [], articles: [] };
    }
  })();
  return cached;
}

/** Friendly footer/page names for Shopify's policy handles. */
export const POLICY_LABEL: Record<string, string> = {
  "refund-policy": "Refunds & returns",
  "shipping-policy": "Shipping",
  "privacy-policy": "Privacy",
  "terms-of-service": "Terms",
};

export const dateFmt = (iso: string) =>
  new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
