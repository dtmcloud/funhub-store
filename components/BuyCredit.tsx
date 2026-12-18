"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "./CartProvider";
import { useEndpoints } from "./Account";
import { accountsEnabled, isSignedIn, startLogin, type Endpoints } from "@/lib/customerAccount";
import { fetchCreditPacks, type CreditPack } from "@/lib/creditPacks";
import { formatPrice } from "@/lib/products";

export function BuyCredit({ endpoints }: { endpoints: Endpoints | null }) {
  const { ep } = useEndpoints(endpoints);
  const { addVariants, mode } = useCart();
  const router = useRouter();
  const [packs, setPacks] = useState<CreditPack[] | null>(null);
  const [error, setError] = useState("");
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
    setBusy(p.variantId);
    try {
      await addVariants([{ variantId: p.variantId, qty: 1 }]);
      router.push("/cart");
    } catch {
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
                {!p.available ? "SOLD OUT" : busy === p.variantId ? "ADDING..." : signedIn ? "BUY CREDIT" : "SIGN IN TO BUY"}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="panel credit-terms">
        <p className="label">HOW IT WORKS</p>
        <ol className="small">
          <li>Pick a pack and pay at checkout (signed in).</li>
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
