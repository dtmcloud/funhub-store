"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "./CartProvider";
import { formatPrice } from "@/lib/products";
import { isSignedIn } from "@/lib/customerAccount";

/** Shown at the top of every page when a customer comes back from Shopify's checkout. */
export function CheckoutReturnBanner() {
  const { checkoutReturn: r, dismissCheckoutReturn, checkoutUrl, busy } = useCart();
  const [going, setGoing] = useState(false);
  const [error, setError] = useState("");
  // the back button often restores the old scroll position; bring the message into view
  useEffect(() => {
    if (r) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [r]);
  if (!r) return null;

  if (r.state === "unfinished") {
    return (
      <div className="panel checkout-return warn" role="status">
        <button type="button" className="return-x" aria-label="Dismiss" onClick={dismissCheckoutReturn}>
          ×
        </button>
        <p className="h4">PAYMENT NOT FINISHED</p>
        <p className="small">
          Your payment didn&apos;t go through, was cancelled or the connection dropped. <strong>No order was placed.</strong>{" "}
          Your cart ({formatPrice(r.total)}) is saved, so you can try again.
        </p>
        <p className="muted small">Items aren&apos;t held for you until payment is complete.</p>
        {error && <p className="warn-text small">{error}</p>}
        <div className="order-actions">
          <button
            type="button"
            className="btn btn-primary btn-small"
            disabled={going || busy}
            onClick={async () => {
              setGoing(true);
              setError("");
              try {
                window.location.assign(await checkoutUrl());
              } catch (e) {
                setError(e instanceof Error ? e.message : "Couldn't open checkout.");
                setGoing(false);
              }
            }}
          >
            {going ? "OPENING..." : "TRY PAYMENT AGAIN"}
          </button>
          <Link href="/cart" className="btn btn-small" onClick={dismissCheckoutReturn}>
            EDIT CART
          </Link>
        </div>
      </div>
    );
  }

  const signedIn = isSignedIn();
  return (
    <div className="panel checkout-return ok" role="status">
      <button type="button" className="return-x" aria-label="Dismiss" onClick={dismissCheckoutReturn}>
        ×
      </button>
      <p className="h4">{r.state === "confirmed" ? `ORDER ${r.orderName} PLACED! 🎉` : "YOUR ORDER WENT THROUGH 🎉"}</p>
      <p className="small">
        {r.state === "confirmed"
          ? "Payment received. We'll email you when it ships, and you can track it any time."
          : "Check your email for the confirmation. It has a link to track your order."}
      </p>
      <div className="order-actions">
        {signedIn ? (
          <Link href="/account" className="btn btn-primary btn-small" onClick={dismissCheckoutReturn}>
            TRACK MY ORDER
          </Link>
        ) : (
          <Link href="/account" className="btn btn-small" onClick={dismissCheckoutReturn}>
            SIGN IN TO TRACK
          </Link>
        )}
        <Link href="/shop" className="btn btn-small" onClick={dismissCheckoutReturn}>
          KEEP SHOPPING
        </Link>
      </div>
    </div>
  );
}
