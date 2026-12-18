"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useCart, type CartItem } from "./CartProvider";
import { formatPrice } from "@/lib/products";
import { RedirectOverlay } from "./RedirectOverlay";
import { closeTab, openPaymentTab, sendTabTo } from "@/lib/paymentWindow";
import { markPendingSeen, PENDING_PATH } from "@/lib/pendingPayment";
import { useRouter } from "next/navigation";
import { fetchAvailability, fetchStockCount, shopifyEnabled } from "@/lib/shopify";

const FREE_SHIPPING_FROM = 100;
const LOW_STOCK = 10;

export function CartCount() {
  const { count, ready } = useCart();
  return (
    <Link href="/cart" className="cart-link" aria-label={`Cart, ${count} items`}>
      CART <span className="badge">{ready ? count : 0}</span>
    </Link>
  );
}

/** Product-page buy box. The static page says whether it was in stock at the last
 *  rebuild; with Shopify connected it re-checks stock live as soon as the page opens. */
export function AddToCart({ item, available }: { item: CartItem; available: boolean }) {
  const { add, mode, error } = useCart();
  const [qty, setQty] = useState(1);
  const [state, setState] = useState<"idle" | "adding" | "added">("idle");
  const [inStock, setInStock] = useState(available);
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!shopifyEnabled || mode !== "shopify") return;
    let alive = true;
    fetchAvailability(item.slug)
      .then((ok) => alive && setInStock(ok))
      .catch(() => {}); // keep the build-time value if the check fails
    fetchStockCount(item.slug).then((n) => alive && setLeft(n));
    return () => {
      alive = false;
    };
  }, [item.slug, mode]);

  const maxQty = left !== null && left > 0 ? left : 99;

  return (
    <>
      <p className={inStock ? (left !== null && left <= LOW_STOCK ? "warn" : "ok") : "warn"}>
        {!inStock ? "SOLD OUT" : left !== null && left <= LOW_STOCK ? `ONLY ${left} LEFT!` : "IN STOCK"}
      </p>
      <div className="add-row">
        <div className="qty">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease">
            -
          </button>
          <span aria-live="polite">{qty}</span>
          <button type="button" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} aria-label="Increase">
            +
          </button>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!inStock || state === "adding"}
          onClick={async () => {
            setState("adding");
            try {
              await add(item, qty);
              setState("added");
              setTimeout(() => setState("idle"), 1100);
            } catch {
              setState("idle");
            }
          }}
        >
          {!inStock ? "SOLD OUT" : state === "adding" ? "ADDING..." : state === "added" ? "ITEM GET!" : "ADD TO CART"}
        </button>
      </div>
      {error && state === "idle" && <p className="warn-text small">{error}</p>}
    </>
  );
}

export function QuickAdd({ item, available }: { item: CartItem; available: boolean }) {
  const { add } = useCart();
  const [state, setState] = useState<"idle" | "adding" | "added">("idle");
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
      disabled={state === "adding"}
      onClick={async () => {
        setState("adding");
        try {
          await add(item);
          setState("added");
          setTimeout(() => setState("idle"), 900);
        } catch {
          setState("idle");
        }
      }}
    >
      {state === "adding" ? "..." : state === "added" ? "+1!" : "+ ADD"}
    </button>
  );
}

function DiscountBox() {
  const { applyDiscount, removeDiscount, discountCodes, busy } = useCart();
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="discount">
      <form
        className="discount-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await applyDiscount(code);
          setMsg({ ok: r.ok, text: r.message });
          if (r.ok) setCode("");
        }}
      >
        <label htmlFor="discount-code" className="sr-only">
          Discount code
        </label>
        <input
          id="discount-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Discount code"
          autoComplete="off"
          autoCapitalize="characters"
        />
        <button type="submit" className="btn btn-small" disabled={busy || !code.trim()}>
          APPLY
        </button>
      </form>
      {discountCodes
        .filter((d) => d.applicable)
        .map((d) => (
          <p key={d.code} className="code-chip">
            <span>&#9733; {d.code}</span>
            <button type="button" className="link-btn" onClick={() => removeDiscount(d.code)}>
              REMOVE
            </button>
          </p>
        ))}
      {msg && <p className={msg.ok ? "ok-text small" : "warn-text small"}>{msg.text}</p>}
    </div>
  );
}

export function CartView() {
  const { lines, setQty, remove, clear, ready, busy, error, subtotal, total, discountTotal, checkoutUrl, forgetCart, mode } =
    useCart();
  const [going, setGoing] = useState(false);
  const restore = useCallback(() => setGoing(false), []);
  const router = useRouter();
  const [checkoutError, setCheckoutError] = useState("");

  if (!ready) return <p className="muted">Loading your cart...</p>;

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

  const freeShipping = total >= FREE_SHIPPING_FROM;

  return (
    <div className="cart-grid">
      <ul className={busy ? "cart-lines is-busy" : "cart-lines"}>
        {lines.map((l) => (
          <li key={l.key} className="panel cart-line">
            <Link href={l.href} className="cart-thumb">
              {l.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="photo" src={l.imageUrl} alt={l.name} width={160} height={160} loading="lazy" />
              )}
            </Link>
            <div className="cart-info">
              <Link href={l.href} className="h4">
                {l.name}
              </Link>
              <span className="muted">{formatPrice(l.unitPrice)} each</span>
            </div>
            <div className="qty">
              <button type="button" onClick={() => setQty(l.key, l.qty - 1)} aria-label="Decrease" disabled={busy}>
                -
              </button>
              <span>{l.qty}</span>
              <button type="button" onClick={() => setQty(l.key, l.qty + 1)} aria-label="Increase" disabled={busy}>
                +
              </button>
            </div>
            <strong className="price">{formatPrice(l.lineTotal)}</strong>
            <button type="button" className="link-btn" onClick={() => remove(l.key)} disabled={busy}>
              REMOVE
            </button>
          </li>
        ))}
      </ul>
      <aside className="panel summary">
        <p className="h3">SUMMARY</p>
        {mode === "shopify" && <DiscountBox />}
        <dl>
          <dt>Subtotal</dt>
          <dd>{formatPrice(subtotal)}</dd>
          {discountTotal > 0 && (
            <>
              <dt>Discount</dt>
              <dd className="ok-text">−{formatPrice(discountTotal)}</dd>
            </>
          )}
          <dt>Shipping</dt>
          <dd>{freeShipping ? "FREE" : "At checkout"}</dd>
          <dt className="total">Total</dt>
          <dd className="total">{formatPrice(total)}</dd>
        </dl>
        {!freeShipping && (
          <p className="muted small">Add {formatPrice(FREE_SHIPPING_FROM - total)} more for free shipping</p>
        )}
        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={busy || going}
          onClick={async () => {
            // open the payment tab right away (browsers block tabs opened later)
            const tab = openPaymentTab();
            setGoing(true);
            setCheckoutError("");
            try {
              const url = await checkoutUrl(); // Shopify's secure checkout
              if (tab) {
                sendTabTo(tab, url);
                markPendingSeen();
                forgetCart();
                router.push(PENDING_PATH); // this tab follows the payment status
              } else {
                window.location.assign(url); // tab blocked: pay in this tab instead
              }
            } catch (e) {
              closeTab(tab);
              setCheckoutError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
              setGoing(false);
            }
          }}
        >
          {going ? "OPENING CHECKOUT..." : "CHECKOUT"}
        </button>
        <RedirectOverlay show={going} onRestore={restore} />
        {(checkoutError || error) && <p className="warn-text small">{checkoutError || error}</p>}
        <p className="muted small">Secure checkout by Shopify. Prices in AUD incl. GST.</p>
        <button type="button" className="link-btn" onClick={() => clear()} disabled={busy}>
          CLEAR CART
        </button>
      </aside>
    </div>
  );
}
