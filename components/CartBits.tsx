"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart, type CartItem } from "./CartProvider";
import ProductImage from "./ProductImage";
import { formatPrice } from "@/lib/products";
import { createCheckout, fetchAvailability, shopifyEnabled } from "@/lib/shopify";

const FREE_SHIPPING_FROM = 100;

export function CartCount() {
  const { count, ready } = useCart();
  return (
    <Link href="/cart" className="cart-link" aria-label={`Cart, ${count} items`}>
      CART <span className="badge">{ready ? count : 0}</span>
    </Link>
  );
}

/** Product-page buy box. The static page says whether it was in stock at the last
 *  rebuild; with Shopify connected it re-checks live as soon as the page opens. */
export function AddToCart({ item, available }: { item: CartItem; available: boolean }) {
  const { add } = useCart();
  const [qty, setQty] = useState(1);
  const [flash, setFlash] = useState(false);
  const [inStock, setInStock] = useState(available);

  useEffect(() => {
    if (!shopifyEnabled) return;
    let alive = true;
    fetchAvailability(item.slug)
      .then((ok) => alive && setInStock(ok))
      .catch(() => {}); // keep the build-time value if the check fails
    return () => {
      alive = false;
    };
  }, [item.slug]);

  return (
    <>
      <p className={inStock ? "ok" : "warn"}>{inStock ? "IN STOCK" : "SOLD OUT"}</p>
      <div className="add-row">
        <div className="qty">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease">
            -
          </button>
          <span aria-live="polite">{qty}</span>
          <button type="button" onClick={() => setQty((q) => q + 1)} aria-label="Increase">
            +
          </button>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!inStock}
          onClick={() => {
            add(item, qty);
            setFlash(true);
            setTimeout(() => setFlash(false), 900);
          }}
        >
          {!inStock ? "SOLD OUT" : flash ? "ITEM GET!" : "ADD TO CART"}
        </button>
      </div>
    </>
  );
}

export function QuickAdd({ item, available }: { item: CartItem; available: boolean }) {
  const { add } = useCart();
  const [flash, setFlash] = useState(false);
  if (!available) {
    return (
      <button type="button" className="btn btn-small" disabled>
        SOLD OUT
      </button>
    );
  }
  return (
    <button
      type="button"
      className="btn btn-small"
      onClick={() => {
        add(item);
        setFlash(true);
        setTimeout(() => setFlash(false), 800);
      }}
    >
      {flash ? "+1!" : "+ ADD"}
    </button>
  );
}

export function CartView() {
  const { lines, setQty, remove, clear, ready } = useCart();
  const [status, setStatus] = useState<"idle" | "working" | "error" | "offline">("idle");
  const [error, setError] = useState("");

  if (!ready) return <p className="muted">Loading your cart...</p>;

  const subtotal = lines.reduce((s, l) => s + l.qty * l.price, 0);
  const freeShipping = subtotal >= FREE_SHIPPING_FROM;

  async function checkout() {
    if (!shopifyEnabled) {
      setStatus("offline");
      return;
    }
    const missing = lines.filter((l) => !l.variantId);
    if (missing.length) {
      setStatus("error");
      setError(`Please remove and re-add: ${missing.map((l) => l.name).join(", ")}.`);
      return;
    }
    setStatus("working");
    try {
      const url = await createCheckout(lines.map((l) => ({ variantId: l.variantId!, qty: l.qty })));
      window.location.assign(url); // Shopify's secure hosted checkout
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    }
  }

  if (lines.length === 0) {
    return (
      <div className="panel center">
        <p className="h3">YOUR CART IS EMPTY</p>
        <p className="muted">Nothing to squeeze yet.</p>
        <Link href="/shop" className="btn btn-primary">
          START SHOPPING
        </Link>
      </div>
    );
  }

  return (
    <div className="cart-grid">
      <ul className="cart-lines">
        {lines.map((l) => (
          <li key={l.slug} className="panel cart-line">
            <Link href={`/products/${l.slug}`} className="cart-thumb">
              <ProductImage image={l.image} sizes="72px" />
            </Link>
            <div className="cart-info">
              <Link href={`/products/${l.slug}`} className="h4">
                {l.name}
              </Link>
              <span className="muted">{formatPrice(l.price)} each</span>
            </div>
            <div className="qty">
              <button type="button" onClick={() => setQty(l.slug, l.qty - 1)} aria-label="Decrease">
                -
              </button>
              <span>{l.qty}</span>
              <button type="button" onClick={() => setQty(l.slug, l.qty + 1)} aria-label="Increase">
                +
              </button>
            </div>
            <strong className="price">{formatPrice(l.qty * l.price)}</strong>
            <button type="button" className="link-btn" onClick={() => remove(l.slug)}>
              REMOVE
            </button>
          </li>
        ))}
      </ul>
      <aside className="panel summary">
        <p className="h3">SUMMARY</p>
        <dl>
          <dt>Subtotal</dt>
          <dd>{formatPrice(subtotal)}</dd>
          <dt>Shipping</dt>
          <dd>{freeShipping ? "FREE" : "At checkout"}</dd>
        </dl>
        {!freeShipping && (
          <p className="muted small">Add {formatPrice(FREE_SHIPPING_FROM - subtotal)} more for free shipping</p>
        )}
        <button
          type="button"
          className="btn btn-primary btn-block"
          onClick={checkout}
          disabled={status === "working"}
        >
          {status === "working" ? "OPENING CHECKOUT..." : "CHECKOUT"}
        </button>
        {status === "offline" && <p className="warn-text small">Checkout isn't connected yet.</p>}
        {status === "error" && <p className="warn-text small">Checkout problem: {error}</p>}
        <p className="muted small">Secure checkout by Shopify. Prices in AUD incl. GST.</p>
        <button type="button" className="link-btn" onClick={clear}>
          CLEAR CART
        </button>
      </aside>
    </div>
  );
}
