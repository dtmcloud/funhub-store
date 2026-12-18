// "Pending payment": when a customer taps Checkout, their cart moves here and the main
// cart goes back to 0. If they come back without paying (back button, refresh, declined
// card, lost connection) they land on /payment, which shows the items and lets them retry.
// Status comes only from Shopify: Shopify deletes a cart once it's paid; unpaid carts stay.

import { fetchLatestOrder, sharedEndpoints, signedInToken } from "./customerAccount";
import { fetchCart, setBuyer, type ShopCart } from "./shopifyCart";

export const PENDING_KEY = "funhub-payment-v1";
export const PENDING_PATH = "/payment";
const MAX_AGE_MS = 30 * 24 * 3600 * 1000; // Shopify drops unpaid carts after ~30 days

export type PendingItem = { name: string; qty: number; lineTotal: number; imageUrl?: string; variantId: string; href: string };
export type PendingPayment = {
  cartId: string;
  startedAt: number;
  items: PendingItem[];
  subtotal: number;
  discountTotal: number;
  total: number;
  seen: boolean; // false = send them to /payment next time they land on the site
  paid?: { orderName: string | null };
};

export function readPending(): PendingPayment | null {
  try {
    const p = JSON.parse(localStorage.getItem(PENDING_KEY) || "null") as PendingPayment | null;
    if (!p || !p.cartId) return null;
    if (Date.now() - p.startedAt > MAX_AGE_MS) {
      localStorage.removeItem(PENDING_KEY);
      return null;
    }
    return p;
  } catch {
    return null;
  }
}
export function writePending(p: PendingPayment | null) {
  try {
    if (p) localStorage.setItem(PENDING_KEY, JSON.stringify(p));
    else localStorage.removeItem(PENDING_KEY);
  } catch {}
}

/** We're already showing /payment in this tab, so don't redirect there again. */
export function markPendingSeen() {
  const p = readPending();
  if (p) writePending({ ...p, seen: true });
}

export function snapshot(cart: ShopCart): PendingPayment {
  return {
    cartId: cart.id,
    startedAt: Date.now(),
    items: cart.lines.map((l) => ({
      name: l.name,
      qty: l.qty,
      lineTotal: l.lineTotal,
      imageUrl: l.imageUrl,
      variantId: l.variantId,
      href: l.href,
    })),
    subtotal: cart.subtotal,
    discountTotal: cart.discountTotal,
    total: cart.total,
    seen: false,
  };
}

/** Shopify checkout link for a cart, with the signed-in customer attached. */
export async function checkoutUrlFor(cartId: string, fallbackUrl?: string): Promise<string> {
  const token = await signedInToken();
  if (token) {
    try {
      const url = new URL((await setBuyer(cartId, token)).checkoutUrl);
      // tells Shopify checkout the customer is signed in (store credit, saved addresses),
      // the same way Shopify's own Hydrogen storefronts do
      url.searchParams.set("logged_in", "true");
      return url.toString();
    } catch (e) {
      console.warn("[checkout] couldn't attach the signed-in customer:", e);
    }
  }
  if (fallbackUrl) return fallbackUrl;
  const c = await fetchCart(cartId);
  if (!c) throw new Error("This checkout is no longer available.");
  return c.checkoutUrl;
}

export type PendingStatus =
  | { state: "waiting"; cart: ShopCart }
  | { state: "paid"; orderName: string | null };

/** Asks Shopify what happened to the pending checkout. */
export async function checkPending(p: PendingPayment): Promise<PendingStatus> {
  if (p.paid) return { state: "paid", orderName: p.paid.orderName };
  const cart = await fetchCart(p.cartId);
  if (cart && cart.lines.length > 0) return { state: "waiting", cart };
  // cart gone = paid. If signed in, find the order number.
  let orderName: string | null = null;
  try {
    const token = await signedInToken();
    if (token) {
      const latest = await fetchLatestOrder(await sharedEndpoints(), token);
      if (latest && Date.parse(latest.processedAt) >= p.startedAt - 5 * 60_000) orderName = latest.name;
    }
  } catch {}
  return { state: "paid", orderName };
}

/**
 * Runs before the page is drawn (inline in <head>), so pressing Back from Shopify's
 * checkout goes straight to /payment without the old page flashing first.
 */
export const RETURN_REDIRECT_SCRIPT = `(function(){
  function go(){try{
    var k=${JSON.stringify(PENDING_KEY)},p=JSON.parse(localStorage.getItem(k)||"null");
    if(!p||p.seen||p.paid||Date.now()-p.startedAt>864e5)return;
    if(location.pathname.indexOf(${JSON.stringify(PENDING_PATH)})===0)return;
    p.seen=true;localStorage.setItem(k,JSON.stringify(p));
    location.replace(${JSON.stringify(PENDING_PATH)});
  }catch(e){}}
  go();
  window.addEventListener("pageshow",function(e){if(e.persisted)go();});
})();`;
