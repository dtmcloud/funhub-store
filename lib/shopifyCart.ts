import { creditFromSku } from "./creditPacks";
// Shopify Cart API (Storefront API) — runs in the browser with the PUBLIC token.
// The cart lives in Shopify from the first "add", so discount codes, real totals
// and stock checks happen on our site before the shopper reaches checkout.

import { storefront } from "./shopify";

export type CartMoney = { amount: number; currency: string };

export type ShopCartLine = {
  lineId: string;
  variantId: string;
  slug: string;
  href: string;
  name: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  imageUrl?: string;
};

export type ShopCart = {
  id: string;
  checkoutUrl: string;
  totalQuantity: number;
  lines: ShopCartLine[];
  subtotal: number; // before discounts
  total: number; // after discounts (shipping/tax are worked out at checkout)
  discountCodes: { code: string; applicable: boolean }[];
  discountTotal: number;
  warnings: string[];
};

const CART_FIELDS = `
  id
  checkoutUrl
  totalQuantity
  discountCodes { code applicable }
  discountAllocations { discountedAmount { amount } }
  cost { subtotalAmount { amount currencyCode } totalAmount { amount currencyCode } }
  lines(first: 100) {
    nodes {
      id
      quantity
      cost { totalAmount { amount } amountPerQuantity { amount } }
      discountAllocations { discountedAmount { amount } }
      merchandise {
        ... on ProductVariant {
          id
          title
          sku
          image { url(transform: { maxWidth: 160, maxHeight: 160, crop: CENTER }) }
          product { handle title featuredImage { url(transform: { maxWidth: 160, maxHeight: 160, crop: CENTER }) } }
        }
      }
    }
  }
`;

type RawCart = {
  id: string;
  checkoutUrl: string;
  totalQuantity: number;
  discountCodes: { code: string; applicable: boolean }[];
  discountAllocations: { discountedAmount: { amount: string } }[];
  cost: { subtotalAmount: { amount: string; currencyCode: string }; totalAmount: { amount: string; currencyCode: string } };
  lines: {
    nodes: {
      id: string;
      quantity: number;
      cost: { totalAmount: { amount: string }; amountPerQuantity: { amount: string } };
      discountAllocations: { discountedAmount: { amount: string } }[];
      merchandise: {
        id: string;
        title: string;
        sku: string | null;
        image: { url: string } | null;
        product: { handle: string; title: string; featuredImage: { url: string } | null };
      };
    }[];
  };
};

type Payload = { cart: RawCart | null; userErrors: { message: string }[]; warnings?: { message: string }[] };

const num = (s: string | undefined) => Number(s ?? 0);

function mapCart(c: RawCart, warnings: string[] = []): ShopCart {
  const lineDiscounts = c.lines.nodes.reduce(
    (s, l) => s + l.discountAllocations.reduce((a, d) => a + num(d.discountedAmount.amount), 0),
    0,
  );
  const orderDiscounts = c.discountAllocations.reduce((s, d) => s + num(d.discountedAmount.amount), 0);
  return {
    id: c.id,
    checkoutUrl: c.checkoutUrl,
    totalQuantity: c.totalQuantity,
    lines: c.lines.nodes.map((l) => ({
      lineId: l.id,
      variantId: l.merchandise.id,
      slug: l.merchandise.product.handle,
      // credit packs have no product page; they link back to /credit and show which pack
      href: creditFromSku(l.merchandise.sku) !== null ? "/credit" : `/products/${l.merchandise.product.handle}`,
      name:
        l.merchandise.title && l.merchandise.title !== "Default Title"
          ? `${l.merchandise.product.title} (${l.merchandise.title})`
          : l.merchandise.product.title,
      qty: l.quantity,
      unitPrice: num(l.cost.amountPerQuantity.amount),
      lineTotal: num(l.cost.totalAmount.amount),
      imageUrl: l.merchandise.image?.url ?? l.merchandise.product.featuredImage?.url ?? undefined,
    })),
    subtotal: num(c.cost.subtotalAmount.amount),
    total: num(c.cost.totalAmount.amount),
    discountCodes: c.discountCodes,
    discountTotal: lineDiscounts + orderDiscounts,
    warnings,
  };
}

function unwrap(p: Payload): ShopCart {
  if (p.userErrors?.length) throw new Error(p.userErrors.map((e) => e.message).join("; "));
  if (!p.cart) throw new Error("Shopify did not return a cart.");
  return mapCart(p.cart, (p.warnings ?? []).map((w) => w.message));
}

const PAYLOAD = `cart { ${CART_FIELDS} } userErrors { message } warnings { message }`;

export async function fetchCart(id: string): Promise<ShopCart | null> {
  const d = await storefront<{ cart: RawCart | null }>(`query Cart($id: ID!) { cart(id: $id) { ${CART_FIELDS} } }`, { id });
  return d.cart ? mapCart(d.cart) : null;
}

export async function createCart(lines: { variantId: string; qty: number }[], customerAccessToken?: string) {
  const input: Record<string, unknown> = { lines: lines.map((l) => ({ merchandiseId: l.variantId, quantity: l.qty })) };
  if (customerAccessToken) input.buyerIdentity = { customerAccessToken };
  const d = await storefront<{ cartCreate: Payload }>(
    `mutation Create($input: CartInput!) { cartCreate(input: $input) { ${PAYLOAD} } }`,
    { input },
  );
  return unwrap(d.cartCreate);
}

export async function addLines(cartId: string, lines: { variantId: string; qty: number }[]) {
  const d = await storefront<{ cartLinesAdd: Payload }>(
    `mutation Add($cartId: ID!, $lines: [CartLineInput!]!) { cartLinesAdd(cartId: $cartId, lines: $lines) { ${PAYLOAD} } }`,
    { cartId, lines: lines.map((l) => ({ merchandiseId: l.variantId, quantity: l.qty })) },
  );
  return unwrap(d.cartLinesAdd);
}

export async function updateLine(cartId: string, lineId: string, qty: number) {
  const d = await storefront<{ cartLinesUpdate: Payload }>(
    `mutation Upd($cartId: ID!, $lines: [CartLineUpdateInput!]!) { cartLinesUpdate(cartId: $cartId, lines: $lines) { ${PAYLOAD} } }`,
    { cartId, lines: [{ id: lineId, quantity: qty }] },
  );
  return unwrap(d.cartLinesUpdate);
}

export async function removeLines(cartId: string, lineIds: string[]) {
  const d = await storefront<{ cartLinesRemove: Payload }>(
    `mutation Rm($cartId: ID!, $lineIds: [ID!]!) { cartLinesRemove(cartId: $cartId, lineIds: $lineIds) { ${PAYLOAD} } }`,
    { cartId, lineIds },
  );
  return unwrap(d.cartLinesRemove);
}

export async function setDiscountCodes(cartId: string, codes: string[]) {
  const d = await storefront<{ cartDiscountCodesUpdate: Payload }>(
    `mutation Disc($cartId: ID!, $codes: [String!]) { cartDiscountCodesUpdate(cartId: $cartId, discountCodes: $codes) { ${PAYLOAD} } }`,
    { cartId, codes },
  );
  return unwrap(d.cartDiscountCodesUpdate);
}

/** Attach a signed-in customer so checkout opens with their email and address filled in. */
export async function setBuyer(cartId: string, customerAccessToken: string) {
  const d = await storefront<{ cartBuyerIdentityUpdate: Payload }>(
    `mutation Buyer($cartId: ID!, $buyerIdentity: CartBuyerIdentityInput!) {
      cartBuyerIdentityUpdate(cartId: $cartId, buyerIdentity: $buyerIdentity) { ${PAYLOAD} }
    }`,
    { cartId, buyerIdentity: { customerAccessToken } },
  );
  return unwrap(d.cartBuyerIdentityUpdate);
}
