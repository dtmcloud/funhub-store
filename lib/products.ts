// Shared catalogue types + the built-in sample catalogue.
//
// When NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN is set, products come from Shopify at
// build time (see lib/catalog.ts) and this local list is not used.

export type Category = {
  slug: string;
  name: string;
  blurb: string;
};

export type ProductImage = {
  url320: string;
  url640: string;
  url1254: string;
  alt: string;
};

export type Product = {
  slug: string; // = Shopify product handle
  name: string;
  price: number; // AUD
  category: string; // category slug
  tagline: string;
  description: string;
  seoTitle?: string;
  seoDescription?: string;
  available: boolean;
  featured?: boolean;
  images: ProductImage[];
  variantId?: string; // Shopify ProductVariant GID, needed for checkout
  updatedAt?: string;
  publishedAt?: string; // when it first went on sale (for "New in")
  tags?: string[]; // Shopify tags (gift guides use e.g. "birthday-kids")
};

// ---------- browsing helpers (shop, categories, home page) ----------

const NEW_DAYS = 30;
/** Added in the last 30 days (worked out when the site is built). */
export const isNew = (p: Product, now = Date.now()) =>
  !!p.publishedAt && now - Date.parse(p.publishedAt) < NEW_DAYS * 24 * 3600 * 1000;

export const PRICE_BANDS = [
  { id: "under-20", label: "Under $20", test: (price: number) => price < 20 },
  { id: "20-50", label: "$20 to $50", test: (price: number) => price >= 20 && price <= 50 },
  { id: "50-plus", label: "$50 and up", test: (price: number) => price > 50 },
] as const;
export type PriceBand = (typeof PRICE_BANDS)[number]["id"];

export const SORTS = [
  { id: "featured", label: "Featured" },
  { id: "new", label: "Newest" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
] as const;
export type SortId = (typeof SORTS)[number]["id"];

export function sortProducts(products: Product[], sort: SortId): Product[] {
  const list = [...products];
  const newest = (p: Product) => Date.parse(p.publishedAt ?? p.updatedAt ?? "") || 0;
  switch (sort) {
    case "new":
      return list.sort((a, b) => newest(b) - newest(a));
    case "price-asc":
      return list.sort((a, b) => a.price - b.price);
    case "price-desc":
      return list.sort((a, b) => b.price - a.price);
    default:
      // featured first, then in-stock, then the order from Shopify
      return list.sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || Number(b.available) - Number(a.available));
  }
}

export const imgSrcSet = (img: ProductImage) => `${img.url320} 320w, ${img.url640} 640w, ${img.url1254} 1254w`;

// Category names here must match the "Type" you set on products in Shopify.
// The slug becomes the page address: /category/<slug>
// Toy types, in menu order. A product's category comes from its "Product type" in Shopify:
// any of the names below (or their aliases) lands in that category; any other type gets its own.
export const CATEGORY_INFO: (Category & { aliases?: string[] })[] = [
  {
    slug: "squishies",
    name: "Squishies",
    blurb: "Soft, squeezable toys that slowly bounce back. Satisfying to squeeze, fun to gift.",
    aliases: ["squishy", "squishies & stress toys", "stress toys", "stress balls", "food squishies", "cute critters"],
  },
  {
    slug: "fidget-toys",
    name: "Fidget Toys",
    blurb: "Pop, spin, click and flip: fidget toys for busy hands at home, school or the desk.",
    aliases: ["fidget", "fidgets", "fidget toy", "pop it", "spinners"],
  },
  {
    slug: "plushies",
    name: "Plushies",
    blurb: "Cuddly plush toys and soft friends to hug, collect and give.",
    aliases: ["plush", "plush toys", "soft toys", "stuffed toys", "plushie"],
  },
  {
    slug: "blind-boxes",
    name: "Blind Boxes",
    blurb: "Surprise boxes and little collectibles: you never know which one you'll get.",
    aliases: ["blind box", "blind boxes & collectibles", "collectibles", "collectible", "figures", "mystery box"],
  },
  {
    slug: "desk-toys",
    name: "Desk Toys",
    blurb: "Fun gadgets and novelty toys that brighten up a desk, room or office.",
    aliases: ["desk toy", "desk toys & gadgets", "gadgets", "gadget", "novelty", "novelty toys"],
  },
  {
    slug: "gift-sets",
    name: "Gift Sets",
    blurb: "Ready-made bundles and multi-packs: easy gifting and great for sharing.",
    aliases: ["gift set", "gift sets & bundles", "bundles", "bundle", "multi-packs", "multi packs", "multipacks"],
  },
];

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Find our category for a Shopify product type (by name or slug); unknown types get their own category. */
export const categoryForType = (type: string): Category => {
  const t = type.trim();
  const key = t.toLowerCase();
  const hit = CATEGORY_INFO.find(
    (c) => c.name.toLowerCase() === key || c.slug === slugify(t) || c.aliases?.includes(key),
  );
  if (hit) return { slug: hit.slug, name: hit.name, blurb: hit.blurb };
  const name = t || "Toys";
  return { slug: slugify(name), name, blurb: `Fun ${name.toLowerCase()} picked by Funhub to make the people you love smile.` };
};

// ---------- built-in sample catalogue (used until Shopify is connected) ----------
const local = (slug: string, alt: string): ProductImage => ({
  url320: `/products/${slug}-320.webp`,
  url640: `/products/${slug}-640.webp`,
  url1254: `/products/${slug}-1254.webp`,
  alt,
});

export const LOCAL_PRODUCTS: Product[] = [
  {
    slug: "fried-egg-squishy",
    name: "Fried Egg Squishy",
    price: 15,
    category: "squishies",
    tagline: "Squeeze it sunny-side up.",
    description:
      "A soft fried-egg squishy with a smooth white and a round, bouncy yolk. Give it a squeeze and the gooey orange centre oozes through the cracks — oddly satisfying, endlessly repeatable.",
    available: true,
    featured: true,
    images: [local("fried-egg-squishy", "Two fried egg squishies held in hand, one squeezed to show gooey orange yolk, one with a round pink yolk")],
  },
  {
    slug: "duck-egg-squishy",
    name: "Duck Egg Squishy",
    price: 12,
    category: "squishies",
    tagline: "Crack the shell, find the runny yolk.",
    description:
      "A smooth, egg-shaped squishy that looks just like a real duck egg. Squeeze until the shell cracks to reveal a runny orange yolk inside. Arrives sealed in its own clear pouch.",
    available: true,
    featured: true,
    images: [local("duck-egg-squishy", "Duck egg squishies in clear sealed pouches, one cracked open with a runny orange yolk")],
  },
  {
    slug: "sweet-potato-squishy",
    name: "Sweet Potato Squishy",
    price: 15,
    category: "squishies",
    tagline: "Crackly shell, soft centre.",
    description:
      "A purple sweet potato squishy with a crackly skin. Squeeze it and the skin breaks apart to reveal a soft, gooey orange centre — the most satisfying crunch-then-squish on the shelf.",
    available: true,
    featured: true,
    images: [
      local("sweet-potato-squishy", "Two purple sweet potato squishies held in hand, one squeezed open to show a gooey orange centre"),
      local("sweet-potato-squishy-2", "Sweet potato squishy with a crackly purple shell and a soft orange centre"),
    ],
  },
  {
    slug: "milk-squishy",
    name: "Milk Squishy",
    price: 12,
    category: "squishies",
    tagline: "A carton of calm.",
    description:
      "A soft milk-pack squishy printed with a classic cow design. Smooth, pillowy and easy to squeeze, it comes in a resealable clear pouch to keep it clean between squishes.",
    available: true,
    images: [local("milk-squishy", "White milk pack squishy with a cow print in a resealable clear pouch")],
  },
  {
    slug: "taro-squishy",
    name: "Taro Squishy",
    price: 14,
    category: "squishies",
    tagline: "Big, soft and dreamy lilac.",
    description:
      "A large, pillowy taro squishy in a soft lilac colour, finished with a cute taro sticker. Squeeze it, knead it, squish it flat — it bounces right back.",
    available: true,
    images: [local("taro-squishy", "Large lilac taro squishy with a taro sticker, held in a clear bag")],
  },
  {
    slug: "chick-squishy",
    name: "Chick Squishy",
    price: 10,
    category: "squishies",
    tagline: "Palm-sized, glossy and blushing.",
    description:
      "A round, glossy yellow chick with rosy cheeks and a tiny orange beak. Small enough to fit in your palm, squishy enough to keep in your pocket all day.",
    available: true,
    featured: true,
    images: [local("chick-squishy", "Two glossy yellow chick squishies with rosy cheeks resting in a hand")],
  },
  {
    slug: "taro-squishy-bars",
    name: "Taro Squishy Bars",
    price: 15,
    category: "gift-sets",
    tagline: "Three lilac bars in one resealable pack.",
    description:
      "A pack of soft lilac taro squishy bars in a resealable pouch. Smooth, stretchy and easy to share — keep one on your desk, one in your bag and give one away.",
    available: true,
    featured: true,
    images: [local("taro-squishy-bars", "Pack of three lilac taro squishy bars in a resealable pouch with a taro sticker")],
  },
];

/** The slice of a product the cart stores. */
export const toCartItem = (p: Product) => ({
  slug: p.slug,
  name: p.name,
  price: p.price,
  image: p.images[0],
  variantId: p.variantId,
});

export const formatPrice = (n: number) =>
  new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(n);
