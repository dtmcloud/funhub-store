// Build-time catalogue: pulls products from Shopify when it's configured,
// otherwise uses the sample products in lib/products.ts.
// Every page calls getCatalog(); the result is cached for the whole build.

import { CREDIT_PACK_TAG } from "./creditPacks";
import "server-only";
import {
  CATEGORY_INFO,
  LOCAL_PRODUCTS,
  categoryForType,
  type Category,
  type Product,
  type ProductImage,
} from "./products";
import { shopifyEnabled, storefront } from "./shopify";
import { TEST_MODE } from "./site";

export type Catalog = {
  products: Product[];
  categories: Category[];
  source: "shopify" | "local";
  /** why the sample catalogue is being used (test mode only) */
  note?: string;
};

type ShopifyProduct = {
  handle: string;
  title: string;
  description: string;
  descriptionHtml: string;
  productType: string;
  tags: string[];
  updatedAt: string;
  publishedAt: string;
  availableForSale: boolean;
  seo: { title: string | null; description: string | null };
  priceRange: { minVariantPrice: { amount: string; currencyCode: string } };
  variants: { nodes: { id: string; availableForSale: boolean }[] };
  images: { nodes: { altText: string | null; w320: string; w640: string; w1254: string }[] };
};

const PRODUCTS_QUERY = `
query Products($cursor: String) {
  products(first: 100, after: $cursor, sortKey: CREATED_AT) {
    pageInfo { hasNextPage endCursor }
    nodes {
      handle title description descriptionHtml productType tags updatedAt publishedAt availableForSale
      seo { title description }
      priceRange { minVariantPrice { amount currencyCode } }
      variants(first: 1) { nodes { id availableForSale } }
      images(first: 10) {
        nodes {
          altText
          w320: url(transform: { maxWidth: 320, maxHeight: 320, crop: CENTER, preferredContentType: WEBP })
          w640: url(transform: { maxWidth: 640, maxHeight: 640, crop: CENTER, preferredContentType: WEBP })
          w1254: url(transform: { maxWidth: 1254, maxHeight: 1254, crop: CENTER, preferredContentType: WEBP })
        }
      }
    }
  }
}`;

const stripTags = (html: string) =>
  html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Tagline convention: the FIRST paragraph of the Shopify description is the short
 * tagline shown on cards; the rest is the full description. With a single
 * paragraph, its first sentence becomes the tagline.
 */
function splitDescription(html: string, plain: string) {
  const paras = html
    .split(/<\/p>/i)
    .map(stripTags)
    .filter(Boolean);
  if (paras.length >= 2) return { tagline: paras[0], description: paras.slice(1).join(" ") };
  const text = paras[0] || plain;
  const first = text.match(/^.+?[.!?](\s|$)/)?.[0]?.trim() || text;
  return { tagline: first, description: text };
}

function mapProduct(p: ShopifyProduct): Product {
  const { tagline, description } = splitDescription(p.descriptionHtml, p.description);
  const images: ProductImage[] = p.images.nodes.map((img) => ({
    url320: img.w320,
    url640: img.w640,
    url1254: img.w1254,
    alt: img.altText || p.title,
  }));
  return {
    slug: p.handle,
    name: p.title,
    price: Number(p.priceRange.minVariantPrice.amount),
    category: categoryForType(p.productType).slug,
    tagline,
    description,
    seoTitle: p.seo.title || undefined,
    seoDescription: p.seo.description || undefined,
    available: p.availableForSale,
    featured: p.tags.some((t) => t.toLowerCase() === "featured"),
    tags: p.tags,
    images,
    variantId: p.variants.nodes[0]?.id,
    updatedAt: p.updatedAt,
    publishedAt: p.publishedAt,
  };
}

async function loadFromShopify(): Promise<Catalog> {
  const all: ShopifyProduct[] = [];
  let cursor: string | null = null;
  do {
    const data: {
      products: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: ShopifyProduct[] };
    } = await storefront(PRODUCTS_QUERY, { cursor });
    all.push(...data.products.nodes);
    cursor = data.products.pageInfo.hasNextPage ? data.products.pageInfo.endCursor : null;
  } while (cursor);

  // Listed products: anything with a photo and a variant, except old store-credit packs.
  const listed = all
    .filter((p) => !p.tags.some((t) => t.toLowerCase() === CREDIT_PACK_TAG))
    .filter((p) => p.images.nodes.length > 0 && p.variants.nodes.length > 0);
  const products = listed.map(mapProduct);
  if (products.length === 0) {
    throw new Error(
      "Shopify returned 0 products with photos. In Shopify admin, make sure each product is Active, has a photo, " +
        "and is available on the Headless sales channel.",
    );
  }
  const skipped = all.length - products.length;
  if (skipped > 0) console.warn(`[catalog] skipped ${skipped} Shopify product(s) without a photo or variant`);

  // categories (only types that have listed toys): known ones first, then any new product types
  const used = new Map<string, Category>();
  for (const p of listed) {
    const c = categoryForType(p.productType);
    used.set(c.slug, c);
  }
  const categories = [
    ...CATEGORY_INFO.filter((c) => used.has(c.slug)),
    ...[...used.values()].filter((c) => !CATEGORY_INFO.some((k) => k.slug === c.slug)),
  ];
  console.log(`[catalog] loaded ${products.length} products in ${categories.length} categories from Shopify`);
  return { products, categories, source: "shopify" };
}

const localCatalog = (note?: string): Catalog => ({
  products: LOCAL_PRODUCTS,
  categories: CATEGORY_INFO.filter((c) => LOCAL_PRODUCTS.some((p) => p.category === c.slug)),
  source: "local",
  note,
});

let cached: Promise<Catalog> | null = null;

export function getCatalog(): Promise<Catalog> {
  if (!cached) {
    if (!shopifyEnabled) {
      cached = Promise.resolve(localCatalog("Shopify not connected"));
    } else if (TEST_MODE) {
      // While setting up: never break the site. Fall back to sample products and say why.
      cached = loadFromShopify().catch((e: unknown) => {
        const msg = e instanceof Error ? e.message : String(e);
        console.warn(`[catalog] Shopify unavailable, using sample products: ${msg}`);
        return localCatalog(/0 products/.test(msg) ? "Shopify connected, but no products are on the Headless channel yet" : `Shopify error: ${msg.slice(0, 120)}`);
      });
    } else {
      // Live: a broken Shopify connection fails the build, so the last good site stays online.
      cached = loadFromShopify();
    }
  }
  return cached;
}

// convenience helpers
export async function getProduct(slug: string) {
  return (await getCatalog()).products.find((p) => p.slug === slug);
}
export async function getCategory(slug: string) {
  return (await getCatalog()).categories.find((c) => c.slug === slug);
}
export const inCategory = (products: Product[], slug: string) => products.filter((p) => p.category === slug);
export const featured = (products: Product[]) => {
  const f = products.filter((p) => p.featured);
  return f.length ? f : products.slice(0, 5);
};
