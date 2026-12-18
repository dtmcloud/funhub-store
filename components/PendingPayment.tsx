"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useCart } from "./CartProvider";
import { RedirectOverlay } from "./RedirectOverlay";
import { fetchStoreCredit, isSignedIn, sharedEndpoints, signedInToken } from "@/lib/customerAccount";
import {
  checkPending,
  checkoutUrlFor,
  readPending,
  writePending,
  type PendingPayment,
  type PendingStatus,
} from "@/lib/pendingPayment";
import { formatPrice } from "@/lib/products";

const timeFmt = (ms: number) =>
  new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(
    new Date(ms),
  );

export function PendingPaymentView() {
  const { addVariants } = useCart();
  const router = useRouter();
  const [pending, setPending] = useState<PendingPayment | null | undefined>(undefined);
  const [status, setStatus] = useState<PendingStatus | "checking" | "offline">("checking");
  const [busy, setBusy] = useState<"" | "pay" | "edit" | "cancel">("");
  const [error, setError] = useState("");
  const [credit, setCredit] = useState<number | null>(null);
  const restoreBusy = useCallback(() => setBusy(""), []);

  // current balance, straight from Shopify (read-only)
  useEffect(() => {
    (async () => {
      const token = await signedInToken();
      if (!token) return;
      const c = await fetchStoreCredit(await sharedEndpoints(), token);
      if (c) setCredit(c.balance);
    })().catch(() => {});
  }, []);

  const check = useCallback(async (p: PendingPayment) => {
    setStatus("checking");
    try {
      const st = await checkPending(p);
      if (st.state === "paid" && !p.paid) writePending({ ...p, paid: { orderName: st.orderName }, seen: true });
      setStatus(st);
    } catch {
      setStatus("offline");
    }
  }, []);

  useEffect(() => {
    const p = readPending();
    setPending(p);
    if (p) check(p);
  }, [check]);

  if (pending === undefined) return null; // first paint: nothing yet (no flash)

  if (!pending) {
    return (
      <div className="panel center">
        <p className="h3">NO PAYMENTS WAITING</p>
        <p className="muted">You don&apos;t have an unfinished checkout.</p>
        <Link href="/shop" className="btn btn-primary">
          SHOP SQUISHIES
        </Link>
      </div>
    );
  }

  const paid = typeof status === "object" && status.state === "paid";
  const waitingCart = typeof status === "object" && status.state === "waiting" ? status.cart : null;
  // show Shopify's latest numbers when we have them, otherwise what they had at checkout
  const items = waitingCart
    ? waitingCart.lines.map((l) => ({ name: l.name, qty: l.qty, lineTotal: l.lineTotal, imageUrl: l.imageUrl, href: l.href }))
    : pending.items;
  const subtotal = waitingCart?.subtotal ?? pending.subtotal;
  const discount = waitingCart?.discountTotal ?? pending.discountTotal;
  // Always the real price of the items. Shopify's own cart total can drop to $0 once store
  // credit is picked on the payment page, but credit is only taken when the order is placed
  // (and re-checked then), so showing $0 here would wrongly look "already paid".
  const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);

  const pay = async () => {
    setBusy("pay");
    setError("");
    try {
      const url = await checkoutUrlFor(pending.cartId, waitingCart?.checkoutUrl);
      writePending({ ...pending, seen: false }); // coming back again lands here again
      window.location.assign(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open checkout.");
      setBusy("");
    }
  };
  const edit = async () => {
    setBusy("edit");
    setError("");
    try {
      await addVariants(pending.items.map((i) => ({ variantId: i.variantId, qty: i.qty })));
      writePending(null);
      router.push("/cart");
    } catch {
      setError("Couldn't move the items back to your cart. Please try again.");
      setBusy("");
    }
  };
  const cancel = () => {
    if (!window.confirm("Cancel this payment? The items won't be ordered.")) return;
    writePending(null);
    router.push("/shop");
  };

  return (
    <div className="pending">
      <div className={`panel pending-head ${paid ? "is-paid" : "is-waiting"}`}>
        <p className="label">{paid ? "PAYMENT RECEIVED" : "PAYMENT STATUS"}</p>
        <p className="pending-status">
          {status === "checking" ? (
            <span className="chip-status">Checking with Shopify...</span>
          ) : status === "offline" ? (
            <span className="chip-status bad">Couldn&apos;t check: you may be offline</span>
          ) : paid ? (
            <span className="chip-status ok">Paid ✓</span>
          ) : (
            <span className="chip-status bad">Waiting for payment</span>
          )}
        </p>
        {paid ? (
          <>
            <p className="h3">
              {status.orderName ? `ORDER ${status.orderName} IS CONFIRMED 🎉` : "YOUR ORDER IS CONFIRMED 🎉"}
            </p>
            <p className="small">
              {status.orderName
                ? "We'll email you when it ships. Track it any time in your account."
                : "Your confirmation email has a link to track your order."}
            </p>
          </>
        ) : (
          <p className="small">
            Your payment wasn&apos;t completed (cancelled, declined, or the connection dropped).{" "}
            <strong>No order has been placed.</strong> Items aren&apos;t held until payment is
            complete.
          </p>
        )}
        <p className="muted small">Checkout started {timeFmt(pending.startedAt)}</p>
      </div>

      <div className="panel">
        <p className="label">ITEMS</p>
        <ul className="order-items pending-items">
          {items.map((i, n) => (
            <li key={n}>
              {i.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="photo" src={i.imageUrl} alt="" width={56} height={56} loading="lazy" />
              )}
              <span className="grow">
                {i.qty} × {i.name}
              </span>
              <span>{formatPrice(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="pending-sum">
          <dt>Subtotal</dt>
          <dd>{formatPrice(subtotal)}</dd>
          {discount > 0 && (
            <>
              <dt>Discount</dt>
              <dd>−{formatPrice(discount)}</dd>
            </>
          )}
          <dt>Shipping</dt>
          <dd className="muted">At payment</dd>
          <dt className="strong">Order total</dt>
          <dd className="strong">{formatPrice(total)}</dd>
        </dl>
        {!paid && credit !== null && (
          <p className="muted small pending-credit">
            Your store credit: <strong>{formatPrice(credit)}</strong>. Choose it on the payment page; it&apos;s only taken
            when the order is placed. If your balance has changed since, you&apos;ll be asked to pay the difference.
          </p>
        )}
      </div>

      {error && <p className="warn-text small">{error}</p>}
      <RedirectOverlay show={busy === "pay"} onRestore={restoreBusy} />

      <div className="order-actions pending-actions">
        {paid ? (
          <>
            {isSignedIn() ? (
              <Link href="/account" className="btn btn-primary" onClick={() => writePending(null)}>
                TRACK MY ORDER
              </Link>
            ) : (
              <Link href="/account" className="btn" onClick={() => writePending(null)}>
                SIGN IN TO TRACK
              </Link>
            )}
            <Link href="/shop" className="btn" onClick={() => writePending(null)}>
              KEEP SHOPPING
            </Link>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-primary" disabled={!!busy || status === "checking"} onClick={pay}>
              {busy === "pay" ? "OPENING..." : "COMPLETE PAYMENT"}
            </button>
            <button type="button" className="btn" disabled={!!busy} onClick={edit}>
              {busy === "edit" ? "MOVING..." : "EDIT ITEMS"}
            </button>
            <button type="button" className="link-btn" disabled={!!busy} onClick={cancel}>
              CANCEL
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** Small reminder on the cart page while a payment is waiting. */
export function PendingPaymentLink() {
  const [p, setP] = useState<PendingPayment | null>(null);
  useEffect(() => setP(readPending()), []);
  if (!p || p.paid) return null;
  return (
    <Link href="/payment" className="panel pending-link">
      <span>
        <strong>Payment waiting</strong> · {formatPrice(Math.max(0, p.subtotal - p.discountTotal))} from {timeFmt(p.startedAt)}
      </span>
      <span className="text-link">VIEW →</span>
    </Link>
  );
}
