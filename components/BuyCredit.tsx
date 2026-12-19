"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useEndpoints } from "./Account";
import { accountsEnabled, isSignedIn, signedInToken, startLogin, type Endpoints } from "@/lib/customerAccount";
import { createCart } from "@/lib/shopifyCart";
import { checkoutUrlFor, PENDING_PATH, snapshot, writePending } from "@/lib/pendingPayment";
import { closeTab, openPaymentTab, sendTabTo } from "@/lib/paymentWindow";
import { useCart } from "./CartProvider";
import { fetchCreditPacks, type CreditPack } from "@/lib/creditPacks";
import { formatPrice } from "@/lib/products";

export function BuyCredit({ endpoints }: { endpoints: Endpoints | null }) {
  const { ep } = useEndpoints(endpoints);
  const { mode } = useCart();
  const router = useRouter();
  const [packs, setPacks] = useState<CreditPack[] | null>(null);
  const [error, setError] = useState("");
  const [buyError, setBuyError] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setSignedIn(isSignedIn());
    fetchCreditPacks()
      .then(setPacks)
      .catch(() => setError("Credit packs couldn't load. Please try again soon."));
  }, []);

  if (mode !== "shopify" || !accountsEnabled) {
    return <p className="muted">Store credit top-ups are coming soon.</p>;
  }
  if (error) return <p className="warn-text">{error}</p>;
  if (!packs) return <p className="muted">Loading credit packs...</p>;
  if (packs.length === 0) return <p className="muted">No credit packs on sale right now. Check back soon!</p>;

  const buy = async (p: CreditPack) => {
    if (!signedIn) {
      if (ep) startLogin(ep, "/credit");
      return;
    }
    // Credit is bought on its own checkout (never mixed into the main cart), so store credit
    // can be blocked for that checkout without affecting normal orders.
    const tab = openPaymentTab(); // must open inside the tap
    setBusy(p.variantId);
    setBuyError("");
    try {
      const token = await signedInToken();
      const cart = await createCart([{ variantId: p.variantId, qty: 1 }], token);
      const url = await checkoutUrlFor(cart.id, cart.checkoutUrl);
      writePending({ ...snapshot(cart), seen: !!tab });
      if (tab) {
        sendTabTo(tab, url);
        router.push(PENDING_PATH);
      } else {
        window.location.assign(url);
      }
    } catch {
      closeTab(tab);
      setBuyError("Couldn't open checkout. Please try again.");
      setBusy(null);
    }
  };

  return (
    <>
      {!signedIn && (
        <div className="panel notice-ok">
          <p className="small">
            <strong>Sign in first</strong> so the credit lands in your account. Tap a pack and we&apos;ll take you to
            sign in.
          </p>
        </div>
      )}
      <ul className="credit-packs">
        {packs.map((p) => {
          const pct = p.bonus > 0 ? Math.round((p.bonus / p.price) * 100) : 0;
          return (
            <li key={p.variantId} className={`panel credit-pack${pct > 0 ? " has-bonus" : ""}`}>
              {pct > 0 && <span className="bonus-badge">+{pct}% BONUS</span>}
              <p className="label">{p.title || "CREDIT PACK"}</p>
              <p className="pack-get">
                <span className="big-price">{formatPrice(p.credit)}</span>
                <span className="muted small block">store credit</span>
              </p>
              <p className="pack-pay">
                You pay <strong>{formatPrice(p.price)}</strong>
                {p.compareAt && (
                  <>
                    {" "}
                    <s className="muted">{formatPrice(p.compareAt)}</s>
                  </>
                )}
                {p.bonus > 0 && <span className="bonus-text"> · {formatPrice(p.bonus)} free</span>}
              </p>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!p.available || busy === p.variantId}
                onClick={() => buy(p)}
              >
                {!p.available ? "SOLD OUT" : busy === p.variantId ? "OPENING..." : signedIn ? "BUY CREDIT" : "SIGN IN TO BUY"}
              </button>
            </li>
          );
        })}
      </ul>
      {buyError && <p className="warn-text">{buyError}</p>}
      <div className="panel credit-terms">
        <p className="label">HOW IT WORKS</p>
        <ol className="small">
          <li>Pick a pack. Payment opens on its own checkout (your cart isn&apos;t touched).</li>
          <li>
            Pay by card, Apple Pay or Google Pay. <strong>Store credit can&apos;t be used to buy credit</strong>: an order
            paid with store credit is cancelled automatically and your credit is returned.
          </li>
          <li>Your credit appears in your account within a few minutes of payment.</li>
          <li>At your next checkout, choose store credit as payment.</li>
        </ol>
        <p className="muted small">
          Credit is valid for 3 years from purchase, can&apos;t be exchanged for cash, and is held securely by Shopify.
          See your balance and history any time in{" "}
          <Link href="/account?tab=credit" className="text-link">
            your account
          </Link>
          .
        </p>
      </div>
    </>
  );
}
