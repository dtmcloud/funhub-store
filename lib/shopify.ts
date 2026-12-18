// Minimal Shopify Storefront API client. Safe to use in the browser:
// it only ever uses the PUBLIC storefront token (or tokenless access).

// Funhub's store. Both values are PUBLIC by design (the storefront token can only read
// products and create carts). Environment variables override them if set.
const DEFAULT_DOMAIN = "7rc7hz-rc.myshopify.com";
const DEFAULT_PUBLIC_TOKEN = "94ac80500d9a2cc17d3d0530ac7a7e3a";

export const SHOPIFY_DOMAIN = (process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN || DEFAULT_DOMAIN)
  .replace(/^https?:\/\//, "")
  .replace(/\/$/, "");
const TOKEN = process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN || DEFAULT_PUBLIC_TOKEN;
const API_VERSION = process.env.NEXT_PUBLIC_SHOPIFY_API_VERSION || "2026-07";

// Optional full endpoint override (used for local testing against a mock server)
const ENDPOINT_OVERRIDE = process.env.NEXT_PUBLIC_SHOPIFY_ENDPOINT || "";

export const shopifyEnabled = SHOPIFY_DOMAIN.length > 0 || ENDPOINT_OVERRIDE.length > 0;

export async function storefront<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  if (!shopifyEnabled) throw new Error("Shopify is not configured (NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN is empty).");
  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (TOKEN) headers["X-Shopify-Storefront-Access-Token"] = TOKEN;

  const endpoint = ENDPOINT_OVERRIDE || `https://${SHOPIFY_DOMAIN}/api/${API_VERSION}/graphql.json`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`Shopify request failed: HTTP ${res.status} ${res.statusText}`);
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) throw new Error(`Shopify error: ${json.errors.map((e) => e.message).join("; ")}`);
  if (!json.data) throw new Error("Shopify returned no data.");
  return json.data;
}

// ---------- used in the browser ----------

/** Live availability check for one product (runs after the static page loads). */
export async function fetchAvailability(handle: string) {
  const data = await storefront<{ product: { availableForSale: boolean } | null }>(
    `query Avail($handle: String!) { product(handle: $handle) { availableForSale } }`,
    { handle },
  );
  return data.product?.availableForSale ?? false;
}

/** Create a Shopify cart from our local cart lines and return the hosted checkout URL. */
export async function createCheckout(lines: { variantId: string; qty: number }[]) {
  const data = await storefront<{
    cartCreate: { cart: { checkoutUrl: string } | null; userErrors: { message: string }[] };
  }>(
    `mutation Create($lines: [CartLineInput!]!) {
      cartCreate(input: { lines: $lines }) {
        cart { checkoutUrl }
        userErrors { message }
      }
    }`,
    { lines: lines.map((l) => ({ merchandiseId: l.variantId, quantity: l.qty })) },
  );
  const { cart, userErrors } = data.cartCreate;
  if (userErrors.length) throw new Error(userErrors.map((e) => e.message).join("; "));
  if (!cart) throw new Error("Shopify did not return a cart.");
  return cart.checkoutUrl;
}
