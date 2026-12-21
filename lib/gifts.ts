// Gift guides: groups of toys for an occasion, chosen with tags in Shopify.
//   /gifts/birthday            all birthday gifts
//   /gifts/birthday/<sub>      For kids, For teens, For adults, Under $20
// Tag a product in Shopify with "birthday-kids", "birthday-teens" or "birthday-adults"
// (or just "birthday"). Until anything is tagged, every toy counts as a birthday gift.
import type { Product } from "./products";

export type GiftSub = { slug: string; name: string; blurb: string; match: (p: Product) => boolean };
export type GiftGuide = { slug: string; name: string; short: string; blurb: string; tagPrefix: string; subs: GiftSub[] };

const hasTag = (p: Product, tag: string) => (p.tags ?? []).some((t) => t.toLowerCase() === tag);

export const GIFT_GUIDES: GiftGuide[] = [
  {
    slug: "birthday",
    name: "Birthday Gifts",
    short: "Birthday",
    blurb: "Fun birthday gift ideas for everyone on your list: one gift, two smiles.",
    tagPrefix: "birthday",
    subs: [
      {
        slug: "kids",
        name: "For Kids",
        blurb: "Playful birthday gifts kids will love.",
        match: (p) => hasTag(p, "birthday-kids"),
      },
      {
        slug: "teens",
        name: "For Teens",
        blurb: "Trending birthday gifts for teens.",
        match: (p) => hasTag(p, "birthday-teens"),
      },
      {
        slug: "adults",
        name: "For Adults",
        blurb: "Fun birthday gifts for grown-ups, friends and workmates.",
        match: (p) => hasTag(p, "birthday-adults"),
      },
      {
        slug: "under-20",
        name: "Under $20",
        blurb: "Little birthday gifts that still make a big smile.",
        match: (p) => p.price < 20,
      },
    ],
  },
];

/** Toys in a guide: anything tagged for it (e.g. "birthday" or "birthday-kids"), or every toy if none are tagged yet. */
export function guideProducts(guide: GiftGuide, products: Product[]) {
  const tagged = products.filter((p) =>
    (p.tags ?? []).some((t) => {
      const x = t.toLowerCase();
      return x === guide.tagPrefix || x.startsWith(`${guide.tagPrefix}-`);
    }),
  );
  return tagged.length ? tagged : products;
}

/** Subcategories that actually have toys in them (empty ones are hidden). */
export function guideSubs(guide: GiftGuide, products: Product[]) {
  const pool = guideProducts(guide, products);
  return guide.subs
    .map((s) => ({ ...s, items: pool.filter(s.match) }))
    .filter((s) => s.items.length > 0);
}
