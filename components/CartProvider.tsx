"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ProductImage } from "@/lib/products";
import { discoverEndpoints, fetchLatestOrder, getAccessToken, loadTokens, type Endpoints } from "@/lib/customerAccount";
import {
  addLines,
  createCart,
  fetchCart,
  removeLines,
  setBuyer,
  setDiscountCodes,
  updateLine,
  type ShopCart,
} from "@/lib/shopifyCart";

/** What the cart needs to know about a product when it's added. */
export type CartItem = {
  slug: string;
  name: string;
  price: number;
  image: ProductImage;
  variantId?: string;
};

/** One row on the cart page (same shape in both modes). */
export type UiLine = {
  key: string; // Shopify cart line id, or product slug in local mode
  slug: string;
  href: string;
  name: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  imageUrl?: string;
};

type CartCtx = {
  mode: "shopify" | "local";
  ready: boolean;
  busy: boolean;
  error: string;
  lines: UiLine[];
  count: number;
  subtotal: number;
  total: number;
  discountTotal: number;
  discountCodes: { code: string; applicable: boolean }[];
  add: (item: CartItem, qty?: number) => Promise<void>;
  addVariants: (items: { variantId: string; qty: number }[]) => Promise<void>;
  setQty: (key: string, qty: number) => Promise<void>;
  remove: (key: string) => Promise<void>;
  clear: () => Promise<void>;
  applyDiscount: (code: string) => Promise<{ ok: boolean; message: string }>;
  removeDiscount: (code: string) => Promise<void>;
  /** Returns the Shopify checkout URL (signed-in customers get their details pre-filled). */
  checkoutUrl: () => Promise<string>;
  /** What happened at checkout, worked out from what Shopify reports when the customer comes back. */
  checkoutReturn: CheckoutReturn | null;
  dismissCheckoutReturn: () => void;
};

/**
 * Shopify deletes a cart once its checkout is paid; an unpaid cart stays.
 * So when someone comes back from checkout (back button, refresh, closed tab):
 *   cart still there  -> payment didn't finish (declined, cancelled, connection lost)
 *   cart gone         -> order placed (confirmed against their newest order if signed in)
 */
export type CheckoutReturn =
  | { state: "unfinished"; total: number }
  | { state: "confirmed"; orderName: string }
  | { state: "placed" };

type PendingCheckout = { cartId: string; startedAt: number; total: number };
const PENDING_KEY = "funhub-checkout-v1";
const MAX_PENDING_MS = 30 * 24 * 3600 * 1000; // unpaid Shopify carts expire after ~30 days

const Ctx = createContext<CartCtx | null>(null);
const LOCAL_KEY = "funhub-cart-v2";
const CART_ID_KEY = "funhub-shopify-cart-id";

type LocalLine = CartItem & { qty: number };

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

const signedInToken = () => {
  const t = loadTokens();
  return t && Date.now() < t.expiresAt - 60_000 ? t.access : undefined;
};

/** Like signedInToken, but renews an expired sign-in (tokens last ~1 hour) instead of giving up. */
let endpointsPromise: Promise<Endpoints> | null = null;
async function freshToken(): Promise<string | undefined> {
  if (!loadTokens()) return undefined;
  const quick = signedInToken();
  if (quick) return quick;
  try {
    endpointsPromise ??= discoverEndpoints();
    return (await getAccessToken(await endpointsPromise)) ?? undefined;
  } catch {
    endpointsPromise = null;
    return undefined;
  }
}

export function CartProvider({ mode, children }: { mode: "shopify" | "local"; children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [local, setLocal] = useState<LocalLine[]>([]);
  const [cart, setCart] = useState<ShopCart | null>(null);
  const [checkoutReturn, setCheckoutReturn] = useState<CheckoutReturn | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  // Run Shopify cart operations one at a time, so quick taps can't race each other.
  const run = useCallback(<T,>(fn: () => Promise<T>): Promise<T> => {
    const next = queue.current.then(async () => {
      setBusy(true);
      setError("");
      try {
        return await fn();
      } finally {
        setBusy(false);
      }
    });
    queue.current = next.catch(() => {});
    return next;
  }, []);

  const keep = (c: ShopCart | null) => {
    setCart(c);
    write(CART_ID_KEY, c ? c.id : null);
    if (c?.warnings.length) setError(c.warnings.join(" "));
    return c;
  };

  // ---------- load ----------
  useEffect(() => {
    if (mode === "local") {
      setLocal(read<LocalLine[]>(LOCAL_KEY, []).filter((l) => l && l.slug && l.image && l.qty > 0));
      setReady(true);
      return;
    }
    const id = read<string | null>(CART_ID_KEY, null);
    if (!id) {
      setReady(true);
      return;
    }
    checkReturn(id).finally(() => setReady(true));
    // back button from Shopify checkout can restore this page from memory without reloading
    const onShow = (e: PageTransitionEvent) => {
      const cur = read<string | null>(CART_ID_KEY, null);
      if (e.persisted && cur) checkReturn(cur);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  async function checkReturn(id: string) {
    let c: ShopCart | null;
    try {
      c = await fetchCart(id); // null = paid at checkout (or expired)
    } catch {
      return; // offline etc.: change nothing
    }
    keep(c);
    const pending = read<PendingCheckout | null>(PENDING_KEY, null);
    if (!pending || pending.cartId !== id) return;
    if (Date.now() - pending.startedAt > MAX_PENDING_MS) {
      write(PENDING_KEY, null);
      return;
    }
    if (c && c.lines.length > 0) {
      setCheckoutReturn({ state: "unfinished", total: c.total });
      return;
    }
    write(PENDING_KEY, null);
    setCheckoutReturn({ state: "placed" });
    try {
      const token = await freshToken();
      if (!token) return;
      endpointsPromise ??= discoverEndpoints();
      const latest = await fetchLatestOrder(await endpointsPromise, token);
      // orders can take a moment to appear; allow small clock differences
      if (latest && Date.parse(latest.processedAt) >= pending.startedAt - 5 * 60_000)
        setCheckoutReturn({ state: "confirmed", orderName: latest.name });
    } catch {
      /* keep the "placed" message */
    }
  }

  useEffect(() => {
    if (mode === "local" && ready) write(LOCAL_KEY, local);
  }, [local, ready, mode]);

  // ---------- Shopify mode ----------
  const shopifyAdd = useCallback(
    (lines: { variantId: string; qty: number }[]) =>
      run(async () => {
        try {
          const id = read<string | null>(CART_ID_KEY, null);
          if (id) {
            try {
              keep(await addLines(id, lines));
              return;
            } catch {
              // cart expired or already checked out: start a new one below
            }
          }
          keep(await createCart(lines, signedInToken()));
        } catch (e) {
          setError(e instanceof Error ? e.message : "Couldn't add to cart.");
          throw e;
        }
      }),
    [run],
  );

  const value = useMemo<CartCtx>(() => {
    if (mode === "shopify") {
      const lines: UiLine[] = (cart?.lines ?? []).map((l) => ({
        key: l.lineId,
        slug: l.slug,
        href: l.href,
        name: l.name,
        qty: l.qty,
        unitPrice: l.unitPrice,
        lineTotal: l.lineTotal,
        imageUrl: l.imageUrl,
      }));
      return {
        mode,
        ready,
        busy,
        error,
        lines,
        checkoutReturn,
        dismissCheckoutReturn: () => {
          if (checkoutReturn?.state === "unfinished") write(PENDING_KEY, null);
          setCheckoutReturn(null);
        },
        count: cart?.totalQuantity ?? 0,
        subtotal: cart?.subtotal ?? 0,
        total: cart?.total ?? 0,
        discountTotal: cart?.discountTotal ?? 0,
        discountCodes: cart?.discountCodes ?? [],
        add: async (item, qty = 1) => {
          if (!item.variantId) {
            setError("This product isn't available to buy yet.");
            return;
          }
          await shopifyAdd([{ variantId: item.variantId, qty }]);
        },
        addVariants: (items) => shopifyAdd(items),
        setQty: (key, qty) =>
          run(async () => {
            if (!cart) return;
            keep(qty <= 0 ? await removeLines(cart.id, [key]) : await updateLine(cart.id, key, qty));
          }).catch((e) => setError(e instanceof Error ? e.message : "Couldn't update the cart.")),
        remove: (key) =>
          run(async () => {
            if (cart) keep(await removeLines(cart.id, [key]));
          }).catch((e) => setError(e instanceof Error ? e.message : "Couldn't update the cart.")),
        clear: () =>
          run(async () => {
            keep(null);
          }),
        applyDiscount: (code) =>
          run(async () => {
            if (!cart) return { ok: false, message: "Add something to your cart first." };
            const wanted = code.trim().toUpperCase();
            if (!wanted) return { ok: false, message: "Enter a code." };
            const codes = [...new Set([...cart.discountCodes.map((d) => d.code), wanted])];
            const c = keep(await setDiscountCodes(cart.id, codes))!;
            const hit = c.discountCodes.find((d) => d.code.toUpperCase() === wanted);
            if (!hit?.applicable) {
              // don't keep codes that don't apply
              keep(await setDiscountCodes(c.id, c.discountCodes.filter((d) => d.applicable).map((d) => d.code)));
              return { ok: false, message: `"${wanted}" isn't valid for this cart.` };
            }
            return { ok: true, message: `"${wanted}" applied.` };
          }).catch((e) => ({ ok: false, message: e instanceof Error ? e.message : "Couldn't apply that code." })),
        removeDiscount: (code) =>
          run(async () => {
            if (cart)
              keep(
                await setDiscountCodes(
                  cart.id,
                  cart.discountCodes.filter((d) => d.code !== code).map((d) => d.code),
                ),
              );
          }).catch(() => {}),
        checkoutUrl: () =>
          run(async () => {
            if (!cart) throw new Error("Your cart is empty.");
            write(PENDING_KEY, { cartId: cart.id, startedAt: Date.now(), total: cart.total } satisfies PendingCheckout);
            setCheckoutReturn(null);
            const token = await freshToken();
            if (token) {
              try {
                const url = new URL((await setBuyer(cart.id, token)).checkoutUrl);
                // tells Shopify checkout the customer is signed in (needed for store credit
                // and saved addresses); same as Shopify's own Hydrogen storefronts do
                url.searchParams.set("logged_in", "true");
                return url.toString();
              } catch (e) {
                // not fatal: checkout still works, the customer just types their details
                console.warn("[checkout] couldn't attach the signed-in customer:", e);
              }
            }
            return cart.checkoutUrl;
          }),
      };
    }

    // ---------- local mode (sample products, Shopify not connected) ----------
    const lines: UiLine[] = local.map((l) => ({
      key: l.slug,
      slug: l.slug,
      href: `/products/${l.slug}`,
      name: l.name,
      qty: l.qty,
      unitPrice: l.price,
      lineTotal: l.price * l.qty,
      imageUrl: l.image.url640,
    }));
    const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
    return {
      mode,
      ready,
      busy: false,
      error,
      lines,
      checkoutReturn: null,
      dismissCheckoutReturn: () => {},
      count: lines.reduce((s, l) => s + l.qty, 0),
      subtotal,
      total: subtotal,
      discountTotal: 0,
      discountCodes: [],
      add: async (item, qty = 1) =>
        setLocal((prev) => {
          const hit = prev.find((l) => l.slug === item.slug);
          return hit
            ? prev.map((l) => (l.slug === item.slug ? { ...l, ...item, qty: l.qty + qty } : l))
            : [...prev, { ...item, qty }];
        }),
      addVariants: async () => setError("Shopify isn't connected yet."),
      setQty: async (key, qty) =>
        setLocal((prev) =>
          qty <= 0 ? prev.filter((l) => l.slug !== key) : prev.map((l) => (l.slug === key ? { ...l, qty } : l)),
        ),
      remove: async (key) => setLocal((prev) => prev.filter((l) => l.slug !== key)),
      clear: async () => setLocal([]),
      applyDiscount: async () => ({ ok: false, message: "Discount codes work once Shopify is connected." }),
      removeDiscount: async () => {},
      checkoutUrl: async () => {
        throw new Error("Checkout isn't connected yet (the shop is showing sample products).");
      },
    };
  }, [mode, ready, busy, error, cart, local, run, shopifyAdd, checkoutReturn]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart must be used inside <CartProvider>");
  return c;
}
