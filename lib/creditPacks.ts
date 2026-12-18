// Store-credit top-up packs, managed 100% in Shopify admin (no code changes to adjust):
//
//   Product "Store credit top-up", tag "credit-pack", Headless channel on, no shipping.
//   One variant per pack:
//     Price             = what the customer pays           e.g. $50
//     SKU               = CREDIT-<dollars of credit given>  e.g. CREDIT-100  (promo: 2x)
//     Compare-at price  = optional, shows a crossed-out "normally" price
//
// The page reads these live from Shopify, so a promotion starts the moment you change
// the SKU or price in Shopify. After payment, a Shopify Flow workflow reads the same SKU
// and adds the credit to the customer's account. The website never touches the balance.

import { storefront } from "./shopify";

export const CREDIT_PACK_TAG = "credit-pack";
export const SKU_PREFIX = "CREDIT-";

export type CreditPack = {
  variantId: string;
  title: string;
  price: number; // what they pay
  credit: number; // what they get
  bonus: number; // credit - price
  compareAt: number | null;
  available: boolean;
};

/** "CREDIT-100" -> 100. Anything else -> null (variant is ignored, so a typo never sells a wrong amount). */
export function creditFromSku(sku: string | null | undefined): number | null {
  const m = /^CREDIT-(\d{1,5}(?:\.\d{1,2})?)$/i.exec((sku ?? "").trim());
  if (!m) return null;
  const n = Number(m[1]);
  return n > 0 ? n : null;
}

const QUERY = `
query CreditPacks {
  products(first: 5, query: "tag:credit-pack") {
    nodes {
      tags
      variants(first: 20) {
        nodes { id title sku availableForSale price { amount } compareAtPrice { amount } }
      }
    }
  }
}`;

type Raw = {
  products: {
    nodes: {
      tags: string[];
      variants: {
        nodes: {
          id: string;
          title: string;
          sku: string | null;
          availableForSale: boolean;
          price: { amount: string };
          compareAtPrice: { amount: string } | null;
        }[];
      };
    }[];
  };
};

export async function fetchCreditPacks(): Promise<CreditPack[]> {
  const d = await storefront<Raw>(QUERY);
  const packs: CreditPack[] = [];
  for (const p of d.products.nodes) {
    if (!p.tags.some((t) => t.toLowerCase() === CREDIT_PACK_TAG)) continue;
    for (const v of p.variants.nodes) {
      const credit = creditFromSku(v.sku);
      const price = Number(v.price.amount);
      if (credit === null || !(price > 0)) continue;
      const compareAt = v.compareAtPrice ? Number(v.compareAtPrice.amount) : null;
      packs.push({
        variantId: v.id,
        title: v.title === "Default Title" ? "" : v.title,
        price,
        credit,
        bonus: Math.max(0, Math.round((credit - price) * 100) / 100),
        compareAt: compareAt && compareAt > price ? compareAt : null,
        available: v.availableForSale,
      });
    }
  }
  return packs.sort((a, b) => a.price - b.price);
}
