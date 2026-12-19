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

