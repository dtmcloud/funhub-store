"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ProductImage } from "@/lib/products";

/** What the cart needs to know about a product. Stored with each line so the
 *  cart page works on a static site without loading the whole catalogue. */
export type CartItem = {
  slug: string;
  name: string;
  price: number;
  image: ProductImage;
  variantId?: string;
};
export type CartLine = CartItem & { qty: number };

type CartCtx = {
  lines: CartLine[];
  count: number;
  add: (item: CartItem, qty?: number) => void;
  setQty: (slug: string, qty: number) => void;
  remove: (slug: string) => void;
  clear: () => void;
  ready: boolean;
};

const Ctx = createContext<CartCtx | null>(null);
const KEY = "funhub-cart-v2";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartLine[];
        setLines(parsed.filter((l) => l && l.slug && l.name && l.image && l.qty > 0));
      }
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {}
  }, [lines, ready]);

  const value = useMemo<CartCtx>(
    () => ({
      lines,
      ready,
      count: lines.reduce((s, l) => s + l.qty, 0),
      add: (item, qty = 1) =>
        setLines((prev) => {
          const hit = prev.find((l) => l.slug === item.slug);
          // refresh stored details (price, image, variant) every time it's added
          return hit
            ? prev.map((l) => (l.slug === item.slug ? { ...l, ...item, qty: l.qty + qty } : l))
            : [...prev, { ...item, qty }];
        }),
      setQty: (slug, qty) =>
        setLines((prev) =>
          qty <= 0 ? prev.filter((l) => l.slug !== slug) : prev.map((l) => (l.slug === slug ? { ...l, qty } : l)),
        ),
      remove: (slug) => setLines((prev) => prev.filter((l) => l.slug !== slug)),
      clear: () => setLines([]),
    }),
    [lines, ready],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart must be used inside <CartProvider>");
  return c;
}
